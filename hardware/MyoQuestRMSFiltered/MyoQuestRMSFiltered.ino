#include <Arduino.h>
#include <BLE.h>
#include <atomic>
#include <math.h>
#include "esp_adc/adc_oneshot.h"
#include "esp_timer.h"

static const BLEUUID SERVICE_UUID(
    "176f3000-e4e7-4c9a-b04d-eded841fa145"
);

static const BLEUUID RMS_UUID(
    "176f3001-e4e7-4c9a-b04d-eded841fa145"
);

static constexpr uint32_t SAMPLE_US = 1000;
static constexpr uint32_t SEND_MS = 20;
static constexpr uint16_t WINDOW = 100;

BLECharacteristic rmsChr;
std::atomic<bool> restartAdvertising{false};

adc_oneshot_unit_handle_t adcHandle;
esp_timer_handle_t sampleTimer;

portMUX_TYPE snapshotMux = portMUX_INITIALIZER_UNLOCKED;

uint16_t buffer[WINDOW] = {};

double filteredBuffer[WINDOW] = {};
double filteredSum = 0;
double filteredSumSq = 0;

double previousInput = 0;
double previousHP = 0;
double notchX1 = 0, notchX2 = 0;
double notchY1 = 0, notchY2 = 0;
bool filterReady = false;

struct Snapshot;

uint16_t calculateRMS(const Snapshot& s);
uint16_t calculateFilteredRMS(const Snapshot& s);

double filterSample(double x) {
    // 20 Hz high-pass, Fs = 1000 Hz
    static const double k = tan(PI * 20.0 / 1000.0);
    static const double b = 1.0 / (1.0 + k);
    static const double a = (1.0 - k) / (1.0 + k);

    if (!filterReady) {
        previousInput = x;
        filterReady = true;
    }

    const double hp =
        b * (x - previousInput) + a * previousHP;

    previousInput = x;
    previousHP = hp;

    // 60 Hz notch, Q = 30, Fs = 1000 Hz
    static const double w = 2.0 * PI * 60.0 / 1000.0;
    static const double alpha = sin(w) / 60.0;
    static const double c = cos(w);
    static const double norm = 1.0 + alpha;

    const double y =
        (hp - 2.0*c*notchX1 + notchX2
        + 2.0*c*notchY1
        - (1.0-alpha)*notchY2) / norm;

    notchX2 = notchX1;
    notchX1 = hp;
    notchY2 = notchY1;
    notchY1 = y;

    return y;
}

uint16_t indexPos = 0;
uint16_t filled = 0;

uint64_t sum = 0;
uint64_t sumSq = 0;

uint32_t samples = 0;
uint32_t errors = 0;
uint32_t maxGap = 0;
uint32_t lastSampleUs = 0;
uint32_t sequence = 0;

struct Snapshot {
    double filteredSum;
    double filteredSumSq;
    uint64_t sum;
    uint64_t sumSq;
    uint32_t count;
    uint32_t timeUs;
    uint32_t errors;
    uint32_t maxGap;
    uint16_t raw;
    uint16_t filled;
};

Snapshot latest = {};

struct __attribute__((packed)) Packet {
    uint32_t sequence;
    uint32_t timeUs;
    uint32_t sampleCount;
    uint16_t maxGapUs;
    uint16_t errors;
    uint16_t raw;
    uint16_t rmsX10;
};

static_assert(sizeof(Packet) == 20, "Packet size error");

void halt(const char* message) {
    Serial.println(message);

    while (true) {
        delay(1000);
    }
}

void sampleADC(void*) {
    const uint32_t now =
        static_cast<uint32_t>(esp_timer_get_time());

    int raw = 0;

    if (adc_oneshot_read(
        adcHandle, ADC_CHANNEL_0, &raw
    ) != ESP_OK) {
        errors++;

        portENTER_CRITICAL(&snapshotMux);
        latest.errors = errors;
        portEXIT_CRITICAL(&snapshotMux);

        return;
    }

    if (samples > 0) {
        const uint32_t gap = now - lastSampleUs;
        if (gap > maxGap) maxGap = gap;
    }

    lastSampleUs = now;

    if (filled == WINDOW) {
        const uint32_t old = buffer[indexPos];

        sum -= old;
        sumSq -= old * old;

        const double oldFiltered = filteredBuffer[indexPos];
        filteredSum -= oldFiltered;
        filteredSumSq -= oldFiltered * oldFiltered;
    } else {
        filled++;
    }

    const uint32_t value = static_cast<uint32_t>(raw);

    buffer[indexPos] = value;

    const double filtered = filterSample(value);
    filteredBuffer[indexPos] = filtered;
    filteredSum += filtered;
    filteredSumSq += filtered * filtered;
    indexPos = (indexPos + 1) % WINDOW;

    sum += value;
    sumSq += value * value;

    samples++;

    portENTER_CRITICAL(&snapshotMux);

    latest.filteredSum = filteredSum;
    latest.filteredSumSq = filteredSumSq;
    latest.sum = sum;
    latest.sumSq = sumSq;
    latest.count = samples;
    latest.timeUs = now;
    latest.errors = errors;
    latest.maxGap = maxGap;
    latest.raw = value;
    latest.filled = filled;

    portEXIT_CRITICAL(&snapshotMux);
}

uint16_t calculateRMS(const Snapshot& s) {
    if (s.filled < WINDOW || s.count < 2000 || s.errors > 0) {
        return 65535;
    }

    const double mean =
        static_cast<double>(s.sum) / s.filled;

    double variance =
        static_cast<double>(s.sumSq) / s.filled
        - mean * mean;

    if (variance < 0) variance = 0;

    return static_cast<uint16_t>(
        lround(sqrt(variance) * 10.0)
    );
}

uint16_t calculateFilteredRMS(const Snapshot& s) {
    if (s.filled < WINDOW || s.count < 2000 || s.errors > 0) {
        return 65535;
    }

    const double mean = s.filteredSum / s.filled;
    double variance =
        s.filteredSumSq / s.filled - mean * mean;

    if (variance < 0) variance = 0;

    const double rms = sqrt(variance);

    if (!isfinite(rms) || rms > 2047.5) {
        return 65535;
    }

    return static_cast<uint16_t>(lround(rms * 10.0));
}

void setup() {
    Serial.begin(115200);

    adc_oneshot_unit_init_cfg_t unit = {};
    unit.unit_id = ADC_UNIT_1;
    unit.ulp_mode = ADC_ULP_MODE_DISABLE;

    ESP_ERROR_CHECK(
        adc_oneshot_new_unit(&unit, &adcHandle)
    );

    adc_oneshot_chan_cfg_t channel = {};
    channel.atten = ADC_ATTEN_DB_12;
    channel.bitwidth = ADC_BITWIDTH_12;

    ESP_ERROR_CHECK(
        adc_oneshot_config_channel(
            adcHandle, ADC_CHANNEL_0, &channel
        )
    );

    if (!BLE.begin("MyoQuest-RMS-Bench")) {
        halt("BLE init failed");
    }

    BLEServer server = BLE.createServer();

    if (!server) halt("Server creation failed");

    server.onDisconnect(
        [](BLEServer s,
           const BLEConnInfo& conn,
           uint8_t reason) {
            restartAdvertising.store(true);
        }
    );

    BLEService service =
        server.createService(SERVICE_UUID);

    if (!service) halt("Service creation failed");

    rmsChr = service.createCharacteristic(
        RMS_UUID,
        BLEProperty::Read | BLEProperty::Notify,
        BLEPermission::ReadOpen
    );

    if (!rmsChr) halt("Characteristic creation failed");

    uint8_t initial[20] = {};
    initial[18] = 255;
    initial[19] = 255;

    rmsChr.setValue(initial, sizeof(initial));

    if (!server.start()) {
        halt("Server start failed");
    }

    BLEAdvertising advertising = BLE.getAdvertising();
    advertising.addServiceUUID(SERVICE_UUID);

    if (!advertising.start()) {
        halt("Advertising failed");
    }

    esp_timer_create_args_t timerArgs = {};
    timerArgs.callback = sampleADC;
    timerArgs.dispatch_method = ESP_TIMER_TASK;
    timerArgs.name = "emg_adc";
    timerArgs.skip_unhandled_events = true;

    ESP_ERROR_CHECK(
        esp_timer_create(&timerArgs, &sampleTimer)
    );

    ESP_ERROR_CHECK(
        esp_timer_start_periodic(sampleTimer, SAMPLE_US)
    );

    Serial.println("=== MyoQuest RMS Bench ===");
    Serial.println("ADC target: 1000 Hz");
    Serial.println("RMS window: 100 samples");
    Serial.println("BLE target: 50 Hz");
    Serial.println("High-pass: 20 Hz");
    Serial.println("Notch: 60 Hz, Q=30");
    Serial.println("MODE: FILTERED RMS - BENCH ONLY");
}

void loop() {
    static uint32_t lastSend = 0;

    if (restartAdvertising.exchange(false)) {
        BLEAdvertising advertising =
            BLE.getAdvertising();

        if (!advertising.start()) {
            restartAdvertising.store(true);
            delay(250);
        }
    }

    const uint32_t now = millis();

    if (now - lastSend >= SEND_MS) {
        lastSend = now;

        if (rmsChr.getSubscribedCount() > 0) {
            Snapshot s;

            portENTER_CRITICAL(&snapshotMux);
            s = latest;
            portEXIT_CRITICAL(&snapshotMux);

            Packet packet = {};

            packet.sequence = sequence++;
            packet.timeUs = s.timeUs;
            packet.sampleCount = s.count;

            packet.maxGapUs =
                s.maxGap > 65535 ? 65535 : s.maxGap;

            packet.errors =
                s.errors > 65535 ? 65535 : s.errors;

            packet.raw = s.raw;
            packet.rmsX10 = calculateFilteredRMS(s);

            static uint32_t lastPrint = 0;

            if (now - lastPrint >= 1000) {
                lastPrint = now;
                Serial.printf(
                    "Raw RMS: %.1f | Filtered RMS: %.1f | Gap: %u us\\n",
                    calculateRMS(s) / 10.0,
                    packet.rmsX10 / 10.0,
                    static_cast<unsigned>(s.maxGap)
                );
            }

            rmsChr.setValue(
                reinterpret_cast<const uint8_t*>(&packet),
                sizeof(packet)
            );

            rmsChr.notify();
        }
    }

    delay(1);
}
