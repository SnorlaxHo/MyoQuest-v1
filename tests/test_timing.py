"""MyoQuest v1 - sensor timing tests."""

import sys
import unittest

from pathlib import Path
from unittest.mock import patch

BASE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE / "bridge"))

import acquire


class TimingTests(unittest.TestCase):

    def setUp(self):
        self.channels = acquire.Channels()

        self.channels.put(
            "pose", {"points": {}}, 4.95
        )

        self.channels.put(
            "emg",
            {"status": "ok", "value": 0.5},
            4.98
        )

    def test_sensor_timestamp(self):
        with patch(
            "acquire.time.monotonic",
            return_value=5.0
        ):
            frame = self.channels.packet(0)

        self.assertEqual(
            frame["timing"]["pose"]["t_ms"], 4950
        )
        self.assertEqual(
            frame["timing"]["emg"]["t_ms"], 4980
        )

    def test_sensor_age(self):
        with patch(
            "acquire.time.monotonic",
            return_value=5.0
        ):
            frame = self.channels.packet(0)

        self.assertEqual(
            frame["timing"]["pose"]["age_ms"], 50
        )
        self.assertEqual(
            frame["timing"]["emg"]["age_ms"], 20
        )

    def test_repeated_packet(self):
        with patch(
            "acquire.time.monotonic",
            return_value=5.0
        ):
            first = self.channels.packet(0)
            second = self.channels.packet(1)

        self.assertEqual(
            first["timing"]["emg"]["seq"],
            second["timing"]["emg"]["seq"]
        )

    def test_independent_update(self):
        self.channels.put(
            "emg",
            {"status": "ok", "value": 0.6},
            4.99
        )

        with patch(
            "acquire.time.monotonic",
            return_value=5.0
        ):
            frame = self.channels.packet(0)

        self.assertEqual(
            frame["timing"]["pose"]["seq"], 0
        )
        self.assertEqual(
            frame["timing"]["emg"]["seq"], 1
        )

    def test_expired_timing(self):
        with patch(
            "acquire.time.monotonic",
            return_value=5.4
        ):
            frame = self.channels.packet(0)

        self.assertIsNone(frame["timing"]["pose"])
        self.assertIsNone(frame["timing"]["emg"])
        self.assertIsNone(frame["pose"])
        self.assertEqual(
            frame["emg"]["status"], "disconnected"
        )

    def test_missing_channels(self):
        frame = acquire.Channels().packet(0)

        self.assertIsNone(frame["timing"]["pose"])
        self.assertIsNone(frame["timing"]["emg"])


if __name__ == "__main__":
    unittest.main()
