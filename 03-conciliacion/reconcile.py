"""Reconcile signed movements in integer cents."""
from collections.abc import Iterable
from dataclasses import dataclass


@dataclass(frozen=True)
class Movement:
    reference: str
    cents: int


@dataclass(frozen=True)
class BalanceCheck:
    computed_close: int
    reported_close: int

    @property
    def difference(self) -> int:
        return self.reported_close - self.computed_close


def reconcile(opening: int, reported_close: int, movements: Iterable[Movement]) -> BalanceCheck:
    unique: dict[str, int] = {}
    for movement in movements:
        if not movement.reference:
            raise ValueError("An evidence reference is required")
        if movement.reference in unique and unique[movement.reference] != movement.cents:
            raise ValueError("Same reference, different amount")
        unique[movement.reference] = movement.cents
    return BalanceCheck(opening + sum(unique.values()), reported_close)
