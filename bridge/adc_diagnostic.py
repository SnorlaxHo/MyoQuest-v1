import asyncio
import struct
import time
import statistics
from bleak import BleakClient, BleakScanner

SERVICE = "176f1000-e4e7-4c9a-b04d-eded841fa145"
CHARACTERISTIC = "176f1001-e4e7-4c9a-b04d-eded841fa145"
SECONDS = 10

async def main():
    print("Scanning for MyoQuest ADC device...")

    device = await BleakScanner.find_device_by_filter(
        lambda _, ad: SERVICE in [
            s.lower() for s in (ad.service_uuids or [])
        ],
        timeout=15,
    )

    if device is None:
        raise RuntimeError("ADC device not found")

    print(f"Found: {device.name}")
    samples = []
    invalid = 0

    def on_data(_, data):
        nonlocal invalid

        if len(data) != 2:
            invalid += 1
            return

        adc = struct.unpack("<H", data)[0]

        if not 0 <= adc <= 4095:
            invalid += 1
            return

        samples.append(adc)

    async with BleakClient(device) as client:
        print("BLE Connected")
        start = time.monotonic()
        await client.start_notify(CHARACTERISTIC, on_data)

        for sec in range(SECONDS):
            await asyncio.sleep(1)

            if not client.is_connected:
                raise RuntimeError("BLE disconnected")

            recent = samples[-50:]

            if recent:
                print(
                    f"[{sec+1:02d}s] "
                    f"ADC: {recent[-1]:4d} | "
                    f"Mean: {statistics.mean(recent):.2f} | "
                    f"Received: {len(samples)}"
                )
            else:
                print(f"[{sec+1:02d}s] Waiting for ADC data...")

        await client.stop_notify(CHARACTERISTIC)
        elapsed = time.monotonic() - start

    print("\n=== ADC DIAGNOSTIC RESULT ===")
    print(f"Duration: {elapsed:.2f} s")
    print(f"Received: {len(samples)}")
    print(f"Estimated rate: {len(samples)/elapsed:.2f} Hz")
    print(f"Invalid packets: {invalid}")

    if not samples:
        raise RuntimeError("No ADC samples received")

    print(f"ADC Mean: {statistics.mean(samples):.2f}")
    print(f"ADC Min: {min(samples)}")
    print(f"ADC Max: {max(samples)}")
    print(f"ADC Peak-to-Peak: {max(samples)-min(samples)}")
    print(f"ADC SD: {statistics.pstdev(samples):.2f}")
    print("Source: Physical sensor ADC - BENCH ONLY")

asyncio.run(main())
