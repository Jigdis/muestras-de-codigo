import unittest
from reconcile import Movement, reconcile


class ReconcileTest(unittest.TestCase):
    def test_duplicate_is_counted_once(self):
        data = [Movement("synthetic-1", 1200), Movement("synthetic-1", 1200),
                Movement("synthetic-2", -599)]
        self.assertEqual(reconcile(3000, 3601, data).difference, 0)

    def test_rounding_difference_is_not_silently_adjusted(self):
        self.assertEqual(reconcile(3000, 3602, [Movement("synthetic-3", 601)]).difference, 1)

    def test_conflicting_reference_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "different amount"):
            reconcile(0, 0, [Movement("synthetic-4", 100), Movement("synthetic-4", 200)])


if __name__ == "__main__":
    unittest.main()
