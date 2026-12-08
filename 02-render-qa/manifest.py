"""Verify a trusted manifest against generated artifacts."""
from hashlib import sha256
from pathlib import Path


def verify(root: Path, expected: dict[str, tuple[int, str]]) -> dict[str, str]:
    """Return only failing paths with their reason; reject paths outside root."""
    base = root.resolve()
    errors: dict[str, str] = {}
    for name, (size, digest) in expected.items():
        p = (base / name).resolve()
        if p == base or not p.is_relative_to(base):
            errors[name] = "outside-root"
        elif not p.is_file():
            errors[name] = "missing"
        elif p.stat().st_size != size:
            errors[name] = "size-mismatch"
        else:
            h = sha256()
            with p.open("rb") as source:
                for chunk in iter(lambda: source.read(64 * 1024), b""):
                    h.update(chunk)
            if h.hexdigest() != digest:
                errors[name] = "digest-mismatch"
    return errors
