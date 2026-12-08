"""Distinguish a statement mismatch from missing evidence between statements."""
from dataclasses import dataclass

from reconcile import Movement, reconcile


@dataclass(frozen=True)
class Statement:
    period: str
    currency: str
    opening_cents: int
    closing_cents: int
    movements: tuple[Movement, ...]


def examine(current: Statement, previous_verified: Statement | None = None) -> dict:
    """Review an ordered, adjacent statement pair; caller supplies verification."""
    if previous_verified and previous_verified.currency != current.currency:
        raise ValueError("Do not compare statements in different currencies")
    totals = reconcile(current.opening_cents, current.closing_cents, current.movements)
    gap = (current.opening_cents - previous_verified.closing_cents
           if previous_verified else None)
    return {
        "period": current.period,
        "computed_close_cents": totals.computed_close,
        "detail_difference_cents": totals.difference,
        "opening_gap_cents": gap,
        "status": ("review" if totals.difference or gap else
                   "no-prior-evidence" if gap is None else "balanced"),
    }
