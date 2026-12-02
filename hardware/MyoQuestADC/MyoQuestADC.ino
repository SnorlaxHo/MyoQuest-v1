#include <Arduino.h>
#include <BLE.h>
#include <atomic>

static const BLEUUID SERVICE_UUID(
  "176f1000-e4e7-4c9a-b04d-eded841fa145"
);

static const BLEUUID ADC_UUID(
  "176f1001-e4e7-4c9a-b04d-eded841fa145"
);

static constexpr uint32_t SAMPLE_INTERVAL_MS = 20;

BLECharacteristic adcChr;
std::atomic<bool> restartAdvertising{false};

static constexpr uint8_t ADC_PIN = 0;
uint32_t lastSample = 0;

void halt(const char* message) {
  Serial.println(message);
  while (true) {
    delay(1000);
  }
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
  analogSetPinAttenuation(ADC_PIN, ADC_11db);
  Serial.println("=== MyoQuest ESP32-C3 ===");
  Serial.println("MODE: ADC BENCH ONLY");

  if (!BLE.begin("MyoQuest-ADC-Bench")) {
    halt("ERROR: BLE initialization failed");
  }

  BLEServer server = BLE.createServer();

  if (!server) {
    halt("ERROR: Server creation failed");
  }

  server.onDisconnect(
    [](BLEServer s, const BLEConnInfo &conn, uint8_t reason) {
      restartAdvertising.store(true);
    }
  );

  BLEService service = server.createService(SERVICE_UUID);

  if (!service) {
    halt("ERROR: Service creation failed");
  }

  adcChr = service.createCharacteristic(
    ADC_UUID,
    BLEProperty::Read | BLEProperty::Notify,
    BLEPermission::ReadOpen
  );

  if (!adcChr) {
    halt("ERROR: Characteristic creation failed");
  }

  adcChr.setValue(static_cast<uint16_t>(0));

  if (!server.start()) {
    halt("ERROR: Server start failed");
  }

  BLEAdvertising advertising = BLE.getAdvertising();
  advertising.addServiceUUID(SERVICE_UUID);

  if (!advertising.start()) {
    halt("ERROR: Advertising failed");
  }

  Serial.println("READY: MyoQuest-ADC-Bench");
  Serial.println("ADC notifications: 50 Hz target");
}

void loop() {
  if (restartAdvertising.exchange(false)) {
    BLEAdvertising advertising = BLE.getAdvertising();

    if (!advertising.start()) {
      restartAdvertising.store(true);
      delay(250);
    }
  }

  const uint32_t now = millis();

  if (now - lastSample >= SAMPLE_INTERVAL_MS) {
    lastSample = now;

    if (adcChr.getSubscribedCount() > 0) {
      const uint16_t adc = analogRead(ADC_PIN);
      adcChr.setValue(adc);
      adcChr.notify();
    }
  }

  delay(1);
}
