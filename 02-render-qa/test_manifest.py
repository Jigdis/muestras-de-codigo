from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from manifest import verify


class ManifestTest(unittest.TestCase):
    def test_valid_and_changed(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            p = root / "synthetic-frame.bin"
            p.write_bytes(b"frame")
            expected = {p.name: (5, sha256(b"frame").hexdigest())}
            self.assertEqual(verify(root, expected), {})
            p.write_bytes(b"wrong")
            self.assertEqual(verify(root, expected), {p.name: "digest-mismatch"})

    def test_missing_and_outside_root(self):
        with TemporaryDirectory() as folder:
            self.assertEqual(verify(Path(folder), {"x": (1, ""), "../x": (1, "")}),
                             {"x": "missing", "../x": "outside-root"})


if __name__ == "__main__":
    unittest.main()
