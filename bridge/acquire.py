"""Acquire physical channels and write MyoQuest v1 JSON lines to stdout."""
import argparse
import asyncio
import contextlib
import json
import math
import struct
import sys
import threading
import time

SERVICE = "176f1000-e4e7-4c9a-b04d-eded841fa145"
CHARACTERISTIC = "176f1001-e4e7-4c9a-b04d-eded841fa145"
SIDES = {"left": (7, 11, 13, 15, 23, 25, 27), "right": (8, 12, 14, 16, 24, 26, 28)}
NAMES = ("ear", "shoulder", "elbow", "wrist", "hip", "knee", "ankle")


def envelope(data):
    if len(data) != 2:
        return {"status": "invalid"}
    adc, = struct.unpack("<H", data)
    if adc == 0 or adc >= 4095:
        return {"status": "invalid"}
    return {"status": "ok", "value": adc / 4095}


def project(landmarks, side, width, height):
    points = {}
    for name, index in zip(NAMES, SIDES[side]):
        point = landmarks[index]
        if not all(math.isfinite(v) for v in (point.x, point.y, point.visibility)):
            return None
        points[name] = {"x": point.x, "y": point.y, "v": point.visibility}
    return {"aspect": width / height, "points": points}


class Channels:
    def __init__(self):
        self.lock = threading.Lock()
        self.samples = {}

    def put(self, key, value, timestamp=None):
        with self.lock:
            self.samples[key] = (time.monotonic() if timestamp is None else timestamp, value)

    def packet(self, seq):
        with self.lock:
            now = time.monotonic()
            def latest(key, fallback):
                at, value = self.samples.get(key, (float("-inf"), fallback))
                return value if now - at <= .30 else fallback
            return {"v": 1, "origin": "acquisition", "seq": seq, "t": round(now * 1000), "pose": latest("pose", None),
                    "emg": latest("emg", {"status": "disconnected"})}


def camera(args, channels, stopped):
    import cv2
    import mediapipe as mp
    vision = mp.tasks.vision
    options = vision.PoseLandmarkerOptions(base_options=mp.tasks.BaseOptions(model_asset_path=args.model),
             running_mode=vision.RunningMode.VIDEO, num_poses=1)
    cap = cv2.VideoCapture(args.camera)
    try:
        if not cap.isOpened():
            raise RuntimeError("Camera unavailable. Check macOS camera permission and index.")
        with vision.PoseLandmarker.create_from_options(options) as detector:
            last_ms = -1
            while not stopped.is_set():
                ok, bgr = cap.read()
                stamp = time.monotonic()
                if not ok:
                    channels.put("pose", None)
                    stopped.wait(.05)
                    continue
                rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
                image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                last_ms = max(last_ms + 1, int(stamp * 1000))
                result = detector.detect_for_video(image, last_ms)
                h, w = rgb.shape[:2]
                channels.put("pose", project(result.pose_landmarks[0], args.side, w, h)
                             if result.pose_landmarks else None, stamp)
    finally:
        cap.release()


async def bluetooth(args, channels):
    from bleak import BleakClient, BleakScanner
    while True:
        try:
            if args.ble_id:
                device = await BleakScanner.find_device_by_address(args.ble_id, timeout=5)
            else:
                device = await BleakScanner.find_device_by_filter(
                    lambda _, ad: SERVICE in [s.lower() for s in (ad.service_uuids or [])], timeout=5)
            if device is None:
                raise RuntimeError("No matching EMG peripheral")
            async with BleakClient(device) as client:
                await client.start_notify(CHARACTERISTIC, lambda _, data: channels.put("emg", envelope(data)))
                while client.is_connected:
                    await asyncio.sleep(.2)
        except Exception as error:
            print("BLE:", error, file=sys.stderr)
        finally:
            channels.put("emg", {"status": "disconnected"})
        await asyncio.sleep(1.5)


async def run(args):
    channels, stopped = Channels(), threading.Event()
    def worker():
        try:
            camera(args, channels, stopped)
        except Exception as error:
            print("Camera:", error, file=sys.stderr)
    if args.model:
        threading.Thread(target=worker, daemon=True).start()
    ble = asyncio.create_task(bluetooth(args, channels)) if args.ble else None
    try:
        seq = 0
        while True:
            if ble and ble.done():
                ble.result()
            print(json.dumps(channels.packet(seq), separators=(",", ":"), allow_nan=False), flush=True)
            seq += 1
            await asyncio.sleep(.05)
    finally:
        stopped.set()
        if ble:
            ble.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await ble


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", help="Enable camera with a local pose_landmarker_lite.task")
    parser.add_argument("--camera", type=int, default=0)
    parser.add_argument("--side", choices=SIDES, default="left", help="Anatomical side facing the camera")
    parser.add_argument("--ble", action="store_true", help="Enable BLE envelope notifications")
    parser.add_argument("--ble-id", help="Optional macOS peripheral UUID to select one device")
    try:
        asyncio.run(run(parser.parse_args()))
    except (KeyboardInterrupt, BrokenPipeError):
        pass
