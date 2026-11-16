from datetime import datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.test import TestCase

from catalog.models import Activity, Notice, Source, Taxonomy


class OpportunityApiTests(TestCase):
    """API acceptance checks against an isolated Django test database."""

    @classmethod
    def setUpTestData(cls):
        cls.category = Taxonomy.objects.create(kind='category', code='technology', label='科技竞赛')
        cls.source = Source.objects.create(id='op-source', url='https://example.cdu.edu.cn/opportunity')
        cls.now = datetime(2026, 11, 16, 12, tzinfo=ZoneInfo('Asia/Shanghai'))

    def add(self, activity_id, *, year=2026, deadline=None, stage=None, kind='registration',
            conflict=False, deadline_status=None, stage_status=None):
        activity = Activity.objects.create(id=activity_id, title=activity_id, category=self.category,
                                           visibility='public')
        extras = {}
        if deadline_status:
            extras['deadline_status'] = deadline_status
        if stage_status:
            extras['stage_status'] = stage_status
        Notice.objects.create(id='notice-' + activity_id, activity=activity, source=self.source,
                              year=year, published='2026-11-01', deadline=deadline,
                              deadline_kind=kind, stage_start=stage, conflict=conflict, extras=extras)

    def test_deadline_query_latest_version_order_and_pagination(self):
        self.add('a-old', deadline='2026-11-17T23:59:00+08:00')
        # The newest version must determine eligibility even when an older version is still timely.
        activity = Activity.objects.get(pk='a-old')
        Notice.objects.create(id='notice-a-new', activity=activity, source=self.source, year=2027,
                              published='2026-11-10', deadline='2026-12-01T23:59:00+08:00',
                              deadline_kind='registration')
        self.add('b-mid', deadline='2026-11-18T23:59:00+08:00')
        self.add('c-late', deadline='2026-11-20T23:59:00+08:00')
        self.add('d-outside', deadline='2026-12-16T23:59:00+08:00')
        self.add('e-conflict', deadline='2026-11-17T23:59:00+08:00', conflict=True)
        self.add('f-unconfirmed', deadline='2026-11-17T23:59:00+08:00', deadline_status='unverified')

        with patch('catalog.services.china_now', return_value=self.now):
            first = self.client.get('/api/v1/activities/?view=opportunities&opportunity_kind=deadline&page_size=2&page=1').json()
            second = self.client.get('/api/v1/activities/?view=opportunities&opportunity_kind=deadline&page_size=2&page=2').json()
            invalid = self.client.get('/api/v1/activities/?view=opportunities&opportunity_kind=bogus')

        self.assertEqual(first['count'], 3)
        self.assertEqual(first['total_pages'], 2)
        self.assertEqual([r['id'] for r in first['results']], ['b-mid', 'c-late'])
        self.assertEqual([r['id'] for r in second['results']], ['a-old'])
        self.assertEqual(second['results'][0]['selected_notice_id'], 'notice-a-new')
        self.assertEqual(second['results'][0]['opportunity']['date'], '2026-12-01T23:59:00+08:00')
        self.assertEqual(invalid.status_code, 400)

    def test_event_query_has_its_own_window_and_sorted_by_start(self):
        self.add('event-today', stage='2026-11-16')
        self.add('event-soon', stage='2026-11-17')
        self.add('event-boundary', stage='2026-12-16')
        self.add('event-unverified', stage='2026-11-17', stage_status='unverified')
        with patch('catalog.services.china_now', return_value=self.now):
            payload = self.client.get('/api/v1/activities/?view=opportunities&opportunity_kind=event').json()
        self.assertEqual(payload['count'], 2)
        self.assertEqual([r['id'] for r in payload['results']], ['event-today', 'event-soon'])
        self.assertEqual(payload['results'][0]['opportunity']['status'], 'today')

    def test_phase_filter_upcoming_past_unknown_and_invalid(self):
        self.add('phase-upcoming', stage='2026-11-20')
        self.add('phase-past', stage='2026-11-15')
        self.add('phase-unknown')
        with patch('catalog.services.china_now', return_value=self.now):
            responses = {
                value: self.client.get('/api/v1/activities/?phase=' + value)
                for value in ('upcoming', 'past', 'unknown')
            }
            invalid = self.client.get('/api/v1/activities/?phase=bogus')
        for value, response in responses.items():
            self.assertEqual(response.status_code, 200)
            self.assertEqual({row['id'] for row in response.json()['results']}, {'phase-' + value})
            self.assertEqual(response.json()['count'], 1)
        self.assertEqual(invalid.status_code, 400)
