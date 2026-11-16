import json
import sys
import unittest
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'backend'))
from catalog.opportunities import node


class OpportunityNodeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixtures = json.loads((ROOT / 'tests/fixtures/opportunity-nodes.json').read_text(encoding='utf-8'))
        cls.now = datetime.fromisoformat(cls.fixtures['now']).astimezone(ZoneInfo('Asia/Shanghai'))

    def test_shared_node_fixtures(self):
        for case in self.fixtures['cases']:
            with self.subTest(case=case['name']):
                self.assertEqual(node(case['version'], case['kind'], self.now), case['expected'])


if __name__ == '__main__':
    unittest.main()
