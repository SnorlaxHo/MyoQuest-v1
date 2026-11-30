#include <Arduino.h>
#include <BLE.h>
#include <atomic>

static const BLEUUID SERVICE_UUID(
  "176f2000-e4e7-4c9a-b04d-eded841fa145"
);

static const BLEUUID DIAGNOSTIC_UUID(
  "176f2001-e4e7-4c9a-b04d-eded841fa145"
);

static constexpr uint32_t SAMPLE_INTERVAL_MS = 20;

BLECharacteristic diagnosticChr;
std::atomic<bool> restartAdvertising{false};

uint32_t sequence = 0;
uint32_t lastSample = 0;

void halt(const char* message) {
  Serial.println(message);
  while (true) {
    delay(1000);
  }
}

void setup() {
  Serial.begin(115200);
  Serial.println("=== MyoQuest ESP32-C3 ===");
  Serial.println("MODE: BLE DIAGNOSTIC ONLY");

  if (!BLE.begin("MyoQuest-EMG")) {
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

  diagnosticChr = service.createCharacteristic(
    DIAGNOSTIC_UUID,
    BLEProperty::Read | BLEProperty::Notify,
    BLEPermission::ReadOpen
  );

  if (!diagnosticChr) {
    halt("ERROR: Characteristic creation failed");
  }

  diagnosticChr.setValue(sequence);

  if (!server.start()) {
    halt("ERROR: Server start failed");
  }

  BLEAdvertising advertising = BLE.getAdvertising();
  advertising.addServiceUUID(SERVICE_UUID);

  if (!advertising.start()) {
    halt("ERROR: Advertising failed");
  }

  Serial.println("READY: MyoQuest-EMG");
  Serial.println("Diagnostic notifications: 50 Hz target");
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

    if (diagnosticChr.getSubscribedCount() > 0) {
      sequence++;
      diagnosticChr.setValue(sequence);
      diagnosticChr.notify();
    }
  }

  delay(1);
}
