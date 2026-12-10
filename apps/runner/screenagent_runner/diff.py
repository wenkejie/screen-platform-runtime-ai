from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path


@dataclass
class DiffResult:
    diff_ratio: float | None
    diff_path: str | None
    visual_score: float | None
    error: str | None = None


def compare_images(
    actual_path: Path,
    reference_path: Path,
    diff_path: Path,
) -> DiffResult:
    try:
        from PIL import Image, ImageChops
    except ImportError as exc:
        return DiffResult(
            diff_ratio=None,
            diff_path=None,
            visual_score=None,
            error=f"pillow not installed: {exc}",
        )

    if not actual_path.is_file():
        return DiffResult(None, None, None, error=f"actual missing: {actual_path}")
    if not reference_path.is_file():
        return DiffResult(None, None, None, error=f"reference missing: {reference_path}")

    actual = Image.open(actual_path).convert("RGB")
    reference = Image.open(reference_path).convert("RGB")
    if actual.size != reference.size:
        reference = reference.resize(actual.size, Image.Resampling.LANCZOS)

    diff = ImageChops.difference(actual, reference)
    # Flatten to grayscale intensity for ratio
    gray = diff.convert("L")
    hist = gray.histogram()
    total = sum(hist) or 1
    # Weighted mean absolute difference / 255
    weighted = sum(i * count for i, count in enumerate(hist)) / total
    ratio = weighted / 255.0
    diff_path.parent.mkdir(parents=True, exist_ok=True)
    # Amplify for visibility
    amplified = gray.point(lambda p: min(255, int(p * 4)))
    amplified.convert("RGB").save(diff_path)
    score = max(0.0, round((1.0 - ratio) * 100.0, 2))
    return DiffResult(
        diff_ratio=round(ratio, 6),
        diff_path=str(diff_path),
        visual_score=score,
    )
