// MyoQuest v1 - Arduino Uno R3 Serial EMG
// USB connection: non-human bench testing only.

constexpr bool SIMULATE = true;
constexpr unsigned long SAMPLE_INTERVAL_MS = 20;
constexpr unsigned long BAUD_RATE = 115200;
constexpr int EMG_PIN = A0;

unsigned long previous = 0;
unsigned long sequence = 0;

unsigned int simulatedSample(unsigned long now) {
  unsigned long phase = (now / 20UL) % 100UL;
  unsigned long triangle = phase <= 50 ? phase : 100 - phase;
  return 180 + triangle * 8;
}

void setup() {
  Serial.begin(BAUD_RATE);
  pinMode(EMG_PIN, INPUT);
}

void loop() {
  unsigned long now = millis();

  if (now - previous < SAMPLE_INTERVAL_MS) {
    return;
  }

  previous = now;

  unsigned int adc;

  if (SIMULATE) {
    adc = simulatedSample(now);
  } else {
    adc = analogRead(EMG_PIN);
  }

  Serial.print("MQEMG,1,");
  Serial.print(SIMULATE ? "sim" : "bench");
  Serial.print(",");
  Serial.print(sequence++);
  Serial.print(",");
  Serial.print(now);
  Serial.print(",");
  Serial.println(adc);
}
