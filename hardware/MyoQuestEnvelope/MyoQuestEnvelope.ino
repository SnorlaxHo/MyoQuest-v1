// Nano 33 BLE, 12-bit ADC, envelope output, battery-only when worn.
// See docs/INTEGRATION.md before connecting electrodes.
#include <ArduinoBLE.h>
BLEService emg("176f1000-e4e7-4c9a-b04d-eded841fa145");
BLECharacteristic envelope("176f1001-e4e7-4c9a-b04d-eded841fa145", BLERead | BLENotify, 2, true);
unsigned long previous = 0;
void setup() {
  analogReadResolution(12);
  if (!BLE.begin()) { while (true) delay(100); }
  BLE.setLocalName("MyoQuest-EMG");
  BLE.setAdvertisedService(emg);
  emg.addCharacteristic(envelope);
  BLE.addService(emg);
  const uint8_t initial[2] = {0, 0};
  envelope.writeValue(initial, 2);
  BLE.advertise();
}
void loop() {
  BLE.poll();
  unsigned long now = millis();
  if (now - previous < 20) return;
  previous = now;
  unsigned int sample = analogRead(A0);
  uint8_t bytes[2] = {(uint8_t)sample, (uint8_t)(sample >> 8)};
  envelope.writeValue(bytes, 2);
}
