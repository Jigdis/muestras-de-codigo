from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest

from registro import ReplayConflict, accept, initialize, open_database


class DurableContributionTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "sample.sqlite"
        initialize(self.path)
        self.args = ("test-actor", "attempt-1", "fictional-stop", "Updated label")

    def counts(self):
        db = open_database(self.path)
        try:
            return (
                db.execute("SELECT count(*) FROM contributions").fetchone()[0],
                db.execute("SELECT count(*) FROM replay_log").fetchone()[0],
            )
        finally:
            db.close()

    def test_lost_response_then_fresh_connection(self):
        original = accept(self.path, *self.args)
        # accept closes its connection before returning; a retry opens another.
        self.assertEqual(accept(self.path, *self.args), original)
        self.assertEqual(self.counts(), (1, 1))

    def test_concurrent_retries_store_one_contribution(self):
        participants = 4
        gate = Barrier(participants, timeout=5)

        def run(_):
            gate.wait()
            return accept(self.path, *self.args)["id"]

        with ThreadPoolExecutor(max_workers=participants) as pool:
            ids = set(pool.map(run, range(participants)))
        self.assertEqual(len(ids), 1)
        self.assertEqual(self.counts(), (1, 1))

    def test_another_payload_cannot_reuse_the_same_key(self):
        accept(self.path, *self.args)
        with self.assertRaises(ReplayConflict):
            accept(self.path, *self.args[:3], "Different label")
        self.assertEqual(self.counts(), (1, 1))

    def test_failure_between_writes_leaves_no_orphans(self):
        db = open_database(self.path)
        try:
            db.execute("""
                CREATE TRIGGER test_abort BEFORE INSERT ON replay_log
                BEGIN SELECT RAISE(ABORT, 'synthetic write failure'); END
            """)
        finally:
            db.close()
        with self.assertRaisesRegex(sqlite3.IntegrityError, "synthetic write failure"):
            accept(self.path, *self.args)
        self.assertEqual(self.counts(), (0, 0))
        db = open_database(self.path)
        try:
            db.execute("DROP TRIGGER test_abort")
        finally:
            db.close()
        accept(self.path, *self.args)
        self.assertEqual(self.counts(), (1, 1))
