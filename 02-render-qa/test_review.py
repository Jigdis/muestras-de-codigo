from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from review import ExportReceipt, review


class ExportReviewTests(unittest.TestCase):
    def test_stale_job_cannot_pass_with_identical_bytes(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "frame.bin").write_bytes(b"frame")
            recipe = sha256(b"recipe-v2").hexdigest()
            receipt = ExportReceipt("old", recipe, {"frame.bin": (5, sha256(b"frame").hexdigest())})
            self.assertEqual(review(root, receipt, required={"frame.bin"}, revision="new",
                                    recipe_sha256=recipe), {"receipt": "wrong-inputs"})

    def test_successful_receipt_cannot_omit_expected_frame(self):
        with TemporaryDirectory() as tmp:
            recipe = sha256(b"recipe-v2").hexdigest()
            receipt = ExportReceipt("new", recipe, {})
            self.assertEqual(review(Path(tmp), receipt, required={"frame.bin"}, revision="new",
                                    recipe_sha256=recipe), {"frame.bin": "missing-in-receipt"})
