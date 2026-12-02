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
    } else {
        filled++;
    }

    const uint32_t value = static_cast<uint32_t>(raw);

    buffer[indexPos] = value;
    indexPos = (indexPos + 1) % WINDOW;

    sum += value;
    sumSq += value * value;

    samples++;

    portENTER_CRITICAL(&snapshotMux);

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
    if (s.filled < WINDOW || s.errors > 0) {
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
    Serial.println("MODE: BENCH ONLY");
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
            packet.rmsX10 = calculateRMS(s);

            rmsChr.setValue(
                reinterpret_cast<const uint8_t*>(&packet),
                sizeof(packet)
            );

            rmsChr.notify();
        }
    }

    delay(1);
}
