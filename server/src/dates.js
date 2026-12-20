const TZ = 'Asia/Kolkata';

export function istParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type).value;
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    weekday: get('weekday'),
  };
}

export function istStart(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day) - 5.5 * 60 * 60 * 1000);
}

export function rangeFor(period, now = new Date()) {
  const parts = istParts(now);
  const today = istStart(parts.year, parts.month, parts.day);

  if (period === 'daily') {
    return { from: today, label: 'Today' };
  }

  if (period === 'weekly') {
    const fromMonday = { Sun: 6, Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5 };
    const offset = fromMonday[parts.weekday] ?? 0;
    return {
      from: new Date(today.getTime() - offset * 24 * 60 * 60 * 1000),
      label: 'This week',
    };
  }

  if (period === 'monthly') {
    return { from: istStart(parts.year, parts.month, 1), label: 'This month' };
  }

  if (period === 'yearly') {
    return { from: istStart(parts.year, 1, 1), label: 'This year' };
  }

  return null;
}

export function dayKey(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function monthKey(date) {
  const parts = istParts(date);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function bucketsFor(period, from, now = new Date()) {
  const parts = istParts(now);
  const buckets = [];

  if (period === 'weekly') {
    for (let i = 0; i < 7; i += 1) {
      const date = new Date(from.getTime() + i * 24 * 60 * 60 * 1000);
      if (date > now) break;
      const key = dayKey(date);
      const label = new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: 'numeric',
        timeZone: TZ,
      }).format(date);
      buckets.push({ key, label, total: 0, count: 0 });
    }
  }

  if (period === 'monthly') {
    for (let day = 1; day <= parts.day; day += 1) {
      const date = istStart(parts.year, parts.month, day);
      buckets.push({
        key: dayKey(date),
        label: String(day),
        total: 0,
        count: 0,
      });
    }
  }

  if (period === 'yearly') {
    for (let month = 1; month <= parts.month; month += 1) {
      buckets.push({
        key: `${parts.year}-${String(month).padStart(2, '0')}`,
        label: MONTHS[month - 1],
        total: 0,
        count: 0,
      });
    }
  }

  return buckets;
}

export function bucketKey(period, date) {
  return period === 'yearly' ? monthKey(date) : dayKey(date);
}
