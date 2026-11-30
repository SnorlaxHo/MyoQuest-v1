import base64
import unittest

import cv2
import numpy as np

from bridge.acquire import make_preview


class PreviewTests(unittest.TestCase):

    def test_portrait_dimensions(self):
        image = np.zeros((720, 1280, 3), dtype=np.uint8)
        preview = make_preview(cv2, image, None)

        self.assertIsNotNone(preview)
        self.assertEqual(preview["width"], 360)
        self.assertEqual(preview["height"], 480)

        jpeg = base64.b64decode(preview["jpeg"])
        decoded = cv2.imdecode(
            np.frombuffer(jpeg, dtype=np.uint8),
            cv2.IMREAD_COLOR
        )

        self.assertEqual(decoded.shape[:2], (480, 360))

    def test_crop_landmark_alignment(self):
        image = np.zeros((480, 640, 3), dtype=np.uint8)

        pose = {"points": {
            "shoulder": {"x": .5, "y": .25, "v": .95},
            "elbow": {"x": .5, "y": .5, "v": .95},
            "wrist": {"x": .1, "y": .5, "v": .95},
            "hip": {"x": .5, "y": .75, "v": .1}
        }}

        preview = make_preview(cv2, image, pose)
        points = preview["points"]

        self.assertAlmostEqual(points["shoulder"]["x"], .5)
        self.assertAlmostEqual(points["shoulder"]["y"], .25)
        self.assertAlmostEqual(points["elbow"]["x"], .5)
        self.assertAlmostEqual(points["elbow"]["y"], .5)

        self.assertNotIn("wrist", points)
        self.assertNotIn("hip", points)

        # Original pose coordinates are unchanged.
        self.assertEqual(pose["points"]["wrist"]["x"], .1)

    def test_missing_pose(self):
        image = np.zeros((240, 320, 3), dtype=np.uint8)
        preview = make_preview(cv2, image, None)

        self.assertEqual(preview["points"], {})
        self.assertEqual(preview["width"], 180)
        self.assertEqual(preview["height"], 240)


if __name__ == "__main__":
    unittest.main()
