import concurrent.futures
import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('visits', Path(__file__).parents[1] / 'deploy' / 'visit-counter.py')
visits = importlib.util.module_from_spec(spec)
spec.loader.exec_module(visits)


class CounterTest(unittest.TestCase):
    def test_atomic_and_persistent(self):
        with tempfile.TemporaryDirectory() as directory:
            database = str(Path(directory) / 'visits.sqlite3')
            visits.initialize(database)
            self.assertEqual(visits.visit_count(database), 0)
            with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
                values = list(pool.map(lambda _: visits.visit_count(database, True), range(60)))
            self.assertEqual(sorted(values), list(range(1, 61)))
            visits.initialize(database)
            self.assertEqual(visits.visit_count(database), 60)
            self.assertEqual(visits.visit_count(database, True), 61)


if __name__ == '__main__':
    unittest.main()
