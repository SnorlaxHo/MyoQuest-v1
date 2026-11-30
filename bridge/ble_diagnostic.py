import argparse
import asyncio
import struct
import time

SERVICE = "176f2000-e4e7-4c9a-b04d-eded841fa145"
CHARACTERISTIC = "176f2001-e4e7-4c9a-b04d-eded841fa145"


def decode(data):
    if len(data) != 4:
        raise ValueError("Invalid diagnostic packet")
    return struct.unpack("<I", data)[0]


async def run(seconds):
    from bleak import BleakClient, BleakScanner

    print("Scanning for MyoQuest diagnostic device...")

    device = await BleakScanner.find_device_by_filter(
        lambda _, ad: SERVICE in [
            s.lower() for s in (ad.service_uuids or [])
        ],
        timeout=10,
    )

    if device is None:
        raise RuntimeError("Diagnostic device not found")

    print(f"Found: {device.name} / {device.address}")

    count = 0
    missing = 0
    invalid = 0
    irregular = 0
    previous = None

    def on_data(_, data):
        nonlocal count, missing, invalid, irregular, previous

        try:
            seq = decode(data)
        except ValueError:
            invalid += 1
            return

        if previous is not None:
            delta = (seq - previous) & 0xFFFFFFFF
            if 1 <= delta < 0x80000000:
                missing += delta - 1
            else:
                irregular += 1
                return

        previous = seq
        count += 1

    async with BleakClient(device) as client:
        print("Connected")
        await client.start_notify(CHARACTERISTIC, on_data)

        start = time.monotonic()
        while time.monotonic() - start < seconds:
            if not client.is_connected:
                raise RuntimeError("BLE disconnected")
            await asyncio.sleep(0.1)

        elapsed = time.monotonic() - start
        await client.stop_notify(CHARACTERISTIC)

    print("\n=== BLE DIAGNOSTIC RESULT ===")
    print(f"Duration: {elapsed:.2f} s")
    print(f"Received: {count}")
    print(f"Estimated rate: {count / elapsed:.2f} Hz")
    print(f"Missing: {missing}")
    print(f"Invalid: {invalid}")
    print(f"Irregular: {irregular}")
    print("Source: diagnostic only, NOT physical EMG")

    if count == 0:
        raise RuntimeError("No diagnostic packets received")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seconds", type=int, default=10)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        assert decode(b"\x01\x00\x00\x00") == 1
        assert decode(b"\xff\xff\xff\xff") == 4294967295

        try:
            decode(b"\x00")
        except ValueError:
            pass
        else:
            raise AssertionError("Invalid packet accepted")

        print("BLE diagnostic decoder: PASS")
    else:
        if args.seconds <= 0:
            parser.error("--seconds must be positive")
        asyncio.run(run(args.seconds))
