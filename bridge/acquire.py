"""Acquire physical channels and write MyoQuest v1 JSON lines to stdout."""
import argparse
import base64
import asyncio
import contextlib
import json
import math
import struct
import sys
import threading
import time
import uuid

SERVICE = "176f1000-e4e7-4c9a-b04d-eded841fa145"
CHARACTERISTIC = "176f1001-e4e7-4c9a-b04d-eded841fa145"
RMS_SERVICE = "176f3000-e4e7-4c9a-b04d-eded841fa145"
RMS_CHARACTERISTIC = "176f3001-e4e7-4c9a-b04d-eded841fa145"
SIDES = {"left": (7, 11, 13, 15, 23, 25, 27), "right": (8, 12, 14, 16, 24, 26, 28)}
NAMES = ("ear", "shoulder", "elbow", "wrist", "hip", "knee", "ankle")


def envelope(data):
    if len(data) != 2:
        return {"status": "invalid"}
    adc, = struct.unpack("<H", data)
    if adc == 0 or adc >= 4095:
        return {"status": "invalid"}
    return {"status": "ok", "value": adc / 4095}


def ble_observation(data):
    """Unverified BLE ADC data must never drive exercise scoring."""
    decoded = envelope(data)

    observation = {
        "status": "invalid",
        "source": "bench",
        "transport": "ble",
    }

    if decoded["status"] == "ok":
        adc, = struct.unpack("<H", data)
        observation["adc"] = adc
        observation["adc_fraction"] = decoded["value"]

    return observation


def rms_observation(data):
    """Decode diagnostic RMS without enabling exercise scoring."""

    observation = {
        "status": "invalid",
        "source": "bench",
        "transport": "ble",
        "protocol": "rms_v1",
        "bench_valid": False,
    }

    if len(data) != 20:
        observation["reason"] = "malformed_packet"
        return observation

    seq, device_us, count, gap, errors, raw, rms = (
        struct.unpack("<IIIHHHH", data)
    )

    observation.update({
        "packet_seq": seq,
        "device_t_us": device_us,
        "sample_count": count,
        "max_gap_us": gap,
        "adc_errors": errors,
        "adc": raw,
    })

    if errors:
        observation["reason"] = "adc_error"
        return observation

    if raw == 0 or raw >= 4095:
        observation["reason"] = "adc_out_of_range"
        return observation

    if rms == 65535:
        observation["reason"] = "rms_unavailable"
        return observation

    observation["adc_fraction"] = raw / 4095
    observation["rms_adc_counts"] = rms / 10.0
    observation["bench_valid"] = True

    return observation


def rms_evaluation_observation(data, session):
    observation = rms_observation(data)
    observation["source"] = "rms-eval"
    observation["rms_session"] = session
    return observation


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
        self.sequences = {}

    def put(self, key, value, timestamp=None):
        with self.lock:
            at = time.monotonic() if timestamp is None else timestamp

            sample_seq = self.sequences.get(key, -1) + 1
            self.sequences[key] = sample_seq

            self.samples[key] = (at, value, sample_seq)

    def preview(self, previous):
        with self.lock:
            sample = self.samples.get("preview")
            if sample is None:
                return None
            at, value, seq = sample
            if seq == previous or time.monotonic() - at > 1:
                return None
            return seq, value

    def packet(self, seq):
        with self.lock:
            now = time.monotonic()

            def latest(key, fallback):
                sample = self.samples.get(key)

                if sample is None:
                    return fallback, None

                at, value, sample_seq = sample
                age = now - at

                if age < 0 or age > 0.30:
                    return fallback, None

                timing = {
                    "seq": sample_seq,
                    "t_ms": round(at * 1000),
                    "age_ms": round(age * 1000),
                }

                return value, timing

            pose, pose_timing = latest("pose", None)

            emg, emg_timing = latest(
                "emg",
                {"status": "disconnected"}
            )

            return {
                "v": 1,
                "origin": "acquisition",
                "seq": seq,
                "t": round(now * 1000),
                "pose": pose,
                "emg": emg,
                "timing": {
                    "pose": pose_timing,
                    "emg": emg_timing,
                },
            }


def make_preview(cv2, bgr, pose):
    h, w = bgr.shape[:2]

    # Fixed, centered 3:4 crop.
    # The original pose-estimation image remains unchanged.
    unit = min(w // 3, h // 4)
    if unit < 1:
        return None

    crop_w, crop_h = 3 * unit, 4 * unit
    left = (w - crop_w) // 2
    top = (h - crop_h) // 2

    crop = bgr[
        top:top + crop_h,
        left:left + crop_w
    ]

    output_unit = min(unit, 120)
    width = 3 * output_unit
    height = 4 * output_unit

    image = cv2.resize(
        crop,
        (width, height),
        interpolation=cv2.INTER_AREA
    )

    # Transform normalized landmarks into the crop coordinate system.
    image = cv2.flip(image, 1)
    points = {}

    for name, p in (pose or {}).get("points", {}).items():
        if p["v"] < .55:
            continue

        x = (p["x"] * w - left) / crop_w
        y = (p["y"] * h - top) / crop_h

        if 0 <= x <= 1 and 0 <= y <= 1:
            points[name] = {
                "x": 1.0 - x,
                "y": y,
                "v": p["v"]
            }

    # Image only. Exercise-specific overlay is rendered by the app.
    ok, encoded = cv2.imencode(
        ".jpg",
        image,
        [cv2.IMWRITE_JPEG_QUALITY, 65]
    )

    if not ok or encoded.nbytes > 48000:
        return None

    return {
        "kind": "preview",
        "jpeg": base64.b64encode(
            encoded.tobytes()
        ).decode("ascii"),
        "width": width,
        "height": height,
        "points": points
    }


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
            preview_at = -float("inf")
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
                pose = project(result.pose_landmarks[0], args.side, w, h) if result.pose_landmarks else None
                channels.put("pose", pose, stamp)

                if getattr(args, "preview", False) and stamp - preview_at >= .25:
                    preview_at = stamp
                    preview = make_preview(cv2, bgr, pose)
                    if preview is not None:
                        channels.put("preview", preview, stamp)
    finally:
        cap.release()


async def bluetooth(args, channels):
    from bleak import BleakClient, BleakScanner

    evaluation = getattr(args, "ble_rms_eval", False)
    use_rms = getattr(args, "ble_rms", False) or evaluation

    service_uuid = RMS_SERVICE if use_rms else SERVICE
    characteristic_uuid = (
        RMS_CHARACTERISTIC if use_rms else CHARACTERISTIC
    )
    decoder = rms_observation if use_rms else ble_observation

    while True:
        try:
            if args.ble_id:
                device = await BleakScanner.find_device_by_address(args.ble_id, timeout=5)
            else:
                device = await BleakScanner.find_device_by_filter(
                    lambda _, ad: service_uuid in [s.lower() for s in (ad.service_uuids or [])], timeout=5)
            if device is None:
                raise RuntimeError("No matching EMG peripheral")
            async with BleakClient(device) as client:
                session = uuid.uuid4().hex

                def on_notification(_, data):
                    observation = (
                        rms_evaluation_observation(data, session)
                        if evaluation else decoder(data)
                    )
                    channels.put("emg", observation)

                await client.start_notify(
                    characteristic_uuid, on_notification
                )
                while client.is_connected:
                    await asyncio.sleep(.2)
        except Exception as error:
            print("BLE:", error, file=sys.stderr)
        finally:
            channels.put("emg", {"status": "disconnected"})
        await asyncio.sleep(1.5)


def serial_observation(sample):
    """Keep diagnostic Serial data separate from physical EMG."""
    if sample is None:
        return {"status": "disconnected"}

    return {
        "status": "invalid",
        "source": sample["source"],
        "transport": "serial",
        "sample_seq": sample["seq"],
        "device_t_ms": sample["device_t_ms"],
        "adc": sample["adc"],
        "adc_fraction": sample["adc_fraction"],
    }


def serial_worker(args, channels, stopped):
    try:
        from serial_receiver import receive_serial

        def on_sample(sample, timestamp):
            observation = serial_observation(sample)
            observation["received_t_ms"] = round(timestamp * 1000)
            channels.put("emg", observation, timestamp)

        receive_serial(
            args.serial_port,
            on_sample,
            stopped,
            baudrate=args.serial_baud,
        )

    except Exception as error:
        print("Serial:", error, file=sys.stderr)
        channels.put("emg", {"status": "disconnected"})


async def run(args):
    channels, stopped = Channels(), threading.Event()
    def worker():
        try:
            camera(args, channels, stopped)
        except Exception as error:
            print("Camera:", error, file=sys.stderr)
    if args.model:
        threading.Thread(target=worker, daemon=True).start()
    if args.serial_port:
        threading.Thread(
            target=serial_worker,
            args=(args, channels, stopped),
            daemon=True,
        ).start()

    ble = asyncio.create_task(bluetooth(args, channels)) if (args.ble or getattr(args, "ble_rms", False) or getattr(args, "ble_rms_eval", False)) else None
    try:
        seq = 0
        preview_seq = None
        while True:
            if ble and ble.done():
                ble.result()
            print(json.dumps(channels.packet(seq), separators=(",", ":"), allow_nan=False), flush=True)
            seq += 1
            preview = channels.preview(preview_seq)
            if preview is not None:
                preview_seq, payload = preview
                print(json.dumps(payload, separators=(",", ":"), allow_nan=False), flush=True)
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
    parser.add_argument("--preview", action="store_true",
                        help="Enable ephemeral camera preview streaming")
    parser.add_argument("--side", choices=SIDES, default="left", help="Anatomical side facing the camera")
    emg_input = parser.add_mutually_exclusive_group()
    emg_input.add_argument(
        "--ble", action="store_true",
        help="Enable unverified BLE ADC bench observations"
    )
    emg_input.add_argument(
        "--ble-rms", action="store_true",
        help="Enable diagnostic wireless RMS observations"
    )
    emg_input.add_argument(
        "--ble-rms-eval", action="store_true",
        help="Experimental RMS evaluation input for approved test configurations"
    )
    emg_input.add_argument(
        "--serial-port",
        help="Arduino Uno diagnostic Serial port"
    )
    parser.add_argument(
        "--serial-baud", type=int, default=115200
    )
    parser.add_argument("--ble-id", help="Optional macOS peripheral UUID to select one device")
    try:
        asyncio.run(run(parser.parse_args()))
    except (KeyboardInterrupt, BrokenPipeError):
        pass
