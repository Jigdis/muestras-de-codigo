import unittest

from periods import Statement, examine
from reconcile import Movement


class StatementContinuityTests(unittest.TestCase):
    def test_statement_can_balance_but_break_continuity(self):
        prev = Statement("demo-01", "MXN", 1000, 1000, ())
        new = Statement("demo-02", "MXN", 999, 1499, (Movement("fictional", 500),))
        self.assertEqual(examine(new, prev), {
            "period": "demo-02", "computed_close_cents": 1499,
            "detail_difference_cents": 0, "opening_gap_cents": -1, "status": "review",
        })

    def test_missing_previous_evidence_is_not_zero_difference(self):
        new = Statement("demo-02", "MXN", 0, 0, ())
        self.assertIsNone(examine(new)["opening_gap_cents"])
        self.assertEqual(examine(new)["status"], "no-prior-evidence")

    def test_different_currencies_cannot_be_compared(self):
        prev = Statement("demo-01", "USD", 0, 0, ())
        new = Statement("demo-02", "MXN", 0, 0, ())
        with self.assertRaises(ValueError):
            examine(new, prev)
