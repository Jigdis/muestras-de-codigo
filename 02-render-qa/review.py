"""Check an export against its requested inputs and its output manifest."""
from dataclasses import dataclass
from pathlib import Path

from manifest import verify


@dataclass(frozen=True)
class ExportReceipt:
    revision: str
    recipe_sha256: str
    outputs: dict[str, tuple[int, str]]


def review(root: Path, receipt: ExportReceipt, *, required: set[str],
           revision: str, recipe_sha256: str) -> dict[str, str]:
    """Reject stale provenance before examining files. Do not modify exports."""
    if not required:
        raise ValueError("An export must require at least one output")
    if (receipt.revision, receipt.recipe_sha256) != (revision, recipe_sha256):
        return {"receipt": "wrong-inputs"}
    missing = required.difference(receipt.outputs)
    errors = {name: "missing-in-receipt" for name in sorted(missing)}
    errors.update(verify(root, {name: receipt.outputs[name]
                                for name in sorted(required - missing)}))
    return errors
