import json
from pathlib import Path
import struct
import subprocess
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import patch

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE / "bridge"))
import acquire


class BridgeTests(unittest.TestCase):
    def test_ble_envelope(self):
        self.assertAlmostEqual(acquire.envelope(struct.pack("<H", 2048))["value"], 2048 / 4095)
        for bad in [b"", b"a", b"abc", struct.pack("<H", 4095), struct.pack("<H", 0)]:
            self.assertEqual(acquire.envelope(bad), {"status": "invalid"})

    def test_expiration_is_independent(self):
        c = acquire.Channels()
        with patch("acquire.time.monotonic", return_value=5.0):
            c.put("pose", {"points": {}}, 4.7 - .01)
            c.put("emg", {"status": "ok", "value": .3}, 4.99)
            self.assertIsNone(c.packet(4)["pose"])
            self.assertEqual(c.packet(4)["emg"]["status"], "ok")
        with patch("acquire.time.monotonic", return_value=6):
            self.assertEqual(c.packet(5)["emg"]["status"], "disconnected")

    def test_side_projection_and_aspect(self):
        pts = [SimpleNamespace(x=i/50,y=i/40,visibility=.9) for i in range(33)]
        for side, idx in [("left", 13), ("right", 14)]:
            pose = acquire.project(pts, side, 640, 480)
            self.assertEqual(pose["points"]["elbow"]["x"], idx/50)
            self.assertEqual(pose["aspect"], 4/3)
        pts[13].x = float("nan")
        self.assertIsNone(acquire.project(pts, "left", 640, 480))

    def test_acquisition_process_without_devices(self):
        proc = subprocess.Popen([sys.executable, str(BASE/"bridge"/"acquire.py")], stdout=subprocess.PIPE)
        try:
            frames = [json.loads(proc.stdout.readline()) for _ in range(3)]
            self.assertEqual([f["seq"] for f in frames], [0, 1, 2])
            self.assertGreater(frames[-1]["t"], frames[0]["t"])
            for f in frames:
                self.assertIsNone(f["pose"])
                self.assertEqual(f["emg"]["status"], "disconnected")
        finally:
            proc.terminate()
            proc.wait(timeout=3)
            proc.stdout.close()


if __name__ == "__main__":
    unittest.main()
