import sys
import struct
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(
    0, str(Path(__file__).resolve().parents[1] / "bridge")
)

from acquire import ble_observation, Channels
from ble_diagnostic import decode


class BLEBenchTests(unittest.TestCase):

    def test_adc_metadata(self):
        for adc in (1, 1024, 2048, 4094):
            e = ble_observation(struct.pack("<H", adc))
            self.assertEqual(e["adc"], adc)
            self.assertAlmostEqual(e["adc_fraction"], adc / 4095)

    def test_scoring_isolation(self):
        e = ble_observation(struct.pack("<H", 2048))
        self.assertEqual(e["status"], "invalid")
        self.assertEqual(e["source"], "bench")
        self.assertEqual(e["transport"], "ble")
        self.assertNotIn("value", e)

    def test_invalid_adc_packets(self):
        for data in (
            b"", b"a", b"abc",
            struct.pack("<H", 0),
            struct.pack("<H", 4095),
            struct.pack("<H", 65535)
        ):
            e = ble_observation(data)
            self.assertEqual(e["status"], "invalid")
            self.assertNotIn("adc", e)

    def test_diagnostic_decoder(self):
        self.assertEqual(decode(struct.pack("<I", 123)), 123)
        self.assertEqual(decode(b"\xff" * 4), 4294967295)
        with self.assertRaises(ValueError):
            decode(b"\x01")

    def test_stale_ble_sample_expires(self):
        channels = Channels()
        e = ble_observation(struct.pack("<H", 2048))
        channels.put("emg", e, timestamp=10.0)

        with patch("acquire.time.monotonic", return_value=10.1):
            self.assertEqual(channels.packet(1)["emg"]["adc"], 2048)

        with patch("acquire.time.monotonic", return_value=10.4):
            self.assertEqual(
                channels.packet(2)["emg"]["status"],
                "disconnected"
            )


if __name__ == "__main__":
    unittest.main()
