#include <Arduino.h>

static constexpr uint8_t ADC_PIN = 0;
static constexpr uint32_t SAMPLE_RATE = 1000;
static constexpr uint32_t INTERVAL_US = 1000000 / SAMPLE_RATE;

uint32_t nextSample = 0;
uint32_t reportStart = 0;

uint32_t sampleCount = 0;
uint32_t missedSlots = 0;

uint32_t adcSum = 0;
uint16_t adcMin = 4095;
uint16_t adcMax = 0;

uint32_t lastSample = 0;
uint32_t maxGap = 0;

void setup() {
    Serial.begin(115200);

    analogReadResolution(12);
    analogSetPinAttenuation(ADC_PIN, ADC_11db);

    delay(1000);

    analogRead(ADC_PIN);

    Serial.println("=== MyoQuest EMG Sampling Bench ===");
    Serial.println("Target: 1000 Hz");
    Serial.println("Mode: BENCH ONLY");

    reportStart = micros();
    nextSample = reportStart + INTERVAL_US;
}

void loop() {
    const uint32_t now = micros();

    if ((int32_t)(now - nextSample) >= 0) {

        const uint32_t skipped =
            (now - nextSample) / INTERVAL_US;

        missedSlots += skipped;
        nextSample += (skipped + 1) * INTERVAL_US;

        if (lastSample != 0) {
            const uint32_t gap = now - lastSample;
            if (gap > maxGap) maxGap = gap;
        }

        lastSample = now;

        const uint16_t adc = analogRead(ADC_PIN);

        sampleCount++;
        adcSum += adc;

        if (adc < adcMin) adcMin = adc;
        if (adc > adcMax) adcMax = adc;
    }

    if (now - reportStart >= 1000000) {

        const float elapsed =
            (now - reportStart) / 1000000.0f;

        const float rate = sampleCount / elapsed;

        const float mean =
            sampleCount ? (float)adcSum / sampleCount : 0;

        Serial.printf(
            "Rate: %.2f Hz | Samples: %lu | "
            "Missed: %lu | Mean: %.2f | "
            "Min: %u | Max: %u | MaxGap: %lu us\n",
            rate,
            (unsigned long)sampleCount,
            (unsigned long)missedSlots,
            mean,
            (unsigned)adcMin,
            (unsigned)adcMax,
            (unsigned long)maxGap
        );

        sampleCount = 0;
        missedSlots = 0;
        adcSum = 0;
        adcMin = 4095;
        adcMax = 0;
        maxGap = 0;
        reportStart = now;

        delay(1);
    }

    delayMicroseconds(50);
}
