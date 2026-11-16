"""Recent nodes, independent of storage and shared by list/home callers."""
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

CHINA = ZoneInfo('Asia/Shanghai')
STUDENT_KINDS = {'registration': '报名', 'submission': '作品提交', 'combined': '报名及作品提交'}


def node(version: dict, kind: str, now: datetime) -> dict | None:
    now = now.astimezone(CHINA)
    today = now.date()
    limit = today + timedelta(days=30)
    if version.get('conflict'):
        return None

    def day(raw):
        try:
            return date.fromisoformat(str(raw)[:10])
        except (ValueError, TypeError):
            return None

    def cutoff():
        raw = version.get('deadline')
        if version.get('deadline_status') != 'confirmed' or not raw:
            return None
        try:
            value = datetime.fromisoformat(str(raw).replace('Z', '+00:00'))
            value = value.replace(tzinfo=CHINA) if value.tzinfo is None else value.astimezone(CHINA)
            if version.get('deadline_precision') == 'day':
                value = value.replace(hour=23, minute=59, second=59, microsecond=999999)
            return value
        except ValueError:
            return None

    end = cutoff()
    if kind == 'deadline':
        label = STUDENT_KINDS.get(version.get('deadline_kind'))
        if not label or end is None or end < now or not today <= end.date() < limit:
            return None
        windows = [(day(w.get('start')), day(w.get('end')))
                   for w in version.get('registration_windows') or [] if isinstance(w, dict)]
        windows = [(a, b) for a, b in windows if a and b and a <= b]
        status, text = 'before_deadline', label + '截止未到'
        if windows:
            if any(a <= today <= b for a, b in windows):
                status, text = 'open', label + '中'
            elif any(a > today for a, _ in windows):
                status, text = 'not_open', label + '尚未开始'
            else:
                return None
        stamp = end.isoformat(timespec='seconds')
        return {'kind': kind, 'date': stamp, 'precision': version.get('deadline_precision'),
                'label': label + '截止', 'status': status, 'status_label': text,
                'sort_at': stamp}
    if kind == 'event':
        start = day(version.get('stage_start')) if version.get('stage_status') == 'confirmed' else None
        if start is None or not today <= start < limit:
            return None
        text = '今日开展' if start == today else '即将开展'
        if version.get('deadline_kind') in STUDENT_KINDS and end and end < now:
            text += ' · ' + STUDENT_KINDS[version['deadline_kind']] + '已截止'
        return {'kind': kind, 'date': start.isoformat(), 'precision': 'day',
                'label': '活动开始', 'status': 'today' if start == today else 'upcoming',
                'status_label': text, 'sort_at': start.isoformat()}
    return None
