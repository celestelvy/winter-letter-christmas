import concurrent.futures
import importlib.util
from pathlib import Path
import tempfile
import unittest
from urllib.parse import parse_qs

spec = importlib.util.spec_from_file_location('visits', Path(__file__).parents[1] / 'deploy' / 'visit-counter.py')
visits = importlib.util.module_from_spec(spec)
spec.loader.exec_module(visits)


class CounterTest(unittest.TestCase):
    def test_share_roundtrip_validation_and_restart(self):
        with tempfile.TemporaryDirectory() as directory:
            database = str(Path(directory) / 'visits.sqlite3')
            visits.initialize(database)
            value = {'theme': 'classicEmerald', 'title': '圣诞快乐', 'snow': False, 'tree': '#eeffee', 'star': '#ffeecc', 'note': {'to': 'TO: 你', 'lines': ['愿你平安喜乐。']}}
            token = visits.create_share(database, value)
            self.assertEqual(len(token), 16)
            visits.initialize(database)
            restored = parse_qs(visits.read_share(database, token))
            self.assertEqual(restored['title'], ['圣诞快乐'])
            self.assertEqual(restored['snow'], ['0'])
            self.assertIsNone(visits.read_share(database, '../anything'))
            self.assertIsNone(visits.read_share(database, 'a' * 16))
            with self.assertRaises(ValueError):
                visits.create_share(database, {**value, 'theme': 'constructor'})
            with self.assertRaises(ValueError):
                visits.create_share(database, {**value, 'title': 'a' * 121})
            with self.assertRaises(ValueError):
                visits.create_share(database, {**value, 'speed': float('nan')})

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
