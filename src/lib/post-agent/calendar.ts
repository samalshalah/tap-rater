/**
 * Post agent calendar: which days a location posts on, US federal holidays, local posting times and link tags.
 * Pure functions (no database, no clock unless passed in), shared by the planner and the settings screen.
 */

export const cadences = ['weekly', 'three_a_week', 'every_other_day', 'daily'] as const;
export type Cadence = typeof cadences[number];
export const cadenceLabels: Record<Cadence, string> = { weekly: 'Once a week', three_a_week: '3 a week (Mon, Wed, Fri)', every_other_day: 'Every other day', daily: 'Every day' };

export const approvalModes = ['approve', 'auto_48h', 'auto'] as const;
export type ApprovalMode = typeof approvalModes[number];
export const approvalLabels: Record<ApprovalMode, string> = {
  approve: 'I approve each post',
  auto_48h: 'Post automatically unless I edit or skip it within 48 hours',
  auto: 'Post automatically',
};

export const postTimeZones = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu'] as const;
export type PostTimeZone = typeof postTimeZones[number];
export const timeZoneLabels: Record<PostTimeZone, string> = {
  'America/New_York': 'Eastern', 'America/Chicago': 'Central', 'America/Denver': 'Mountain', 'America/Phoenix': 'Arizona',
  'America/Los_Angeles': 'Pacific', 'America/Anchorage': 'Alaska', 'Pacific/Honolulu': 'Hawaii',
};

/** A calendar date as YYYY-MM-DD; all date math is done at UTC noon so time zones and DST never shift the day. */
export type Day = string;
const toDate = (day: Day) => new Date(`${day}T12:00:00Z`);
export const addDays = (day: Day, count: number): Day => { const date = toDate(day); date.setUTCDate(date.getUTCDate() + count); return date.toISOString().slice(0, 10); };
export const weekday = (day: Day) => toDate(day).getUTCDay(); // 0 Sunday … 6 Saturday
const dayNumber = (day: Day) => Math.round(toDate(day).getTime() / 86_400_000);

/** The local calendar date of an instant in a time zone. */
export function localDay(at: Date, timeZone: string): Day {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** The instant when it is `hour`:00 on `day` in `timeZone` (DST-aware). */
export function zonedTime(day: Day, hour: number, timeZone: string): Date {
  const guess = new Date(`${day}T${String(hour).padStart(2, '0')}:00:00Z`);
  // Offset = what the zone's wall clock shows at `guess`, minus `guess`. Apply it twice to settle across DST changes.
  const offset = (at: Date) => {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(at);
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - at.getTime();
  };
  const first = new Date(guess.getTime() - offset(guess));
  return new Date(guess.getTime() - offset(first));
}

/** Whether a location with this cadence posts on `day`. */
export function postsOn(cadence: Cadence, day: Day): boolean {
  const dow = weekday(day);
  if (cadence === 'daily') return true;
  if (cadence === 'every_other_day') return dayNumber(day) % 2 === 0;
  if (cadence === 'three_a_week') return dow === 1 || dow === 3 || dow === 5;
  return dow === 2; // weekly: Tuesday
}

export type Holiday = { key: string; name: string; day: Day; mood: 'celebrate' | 'honor' };

/** nth (1-based) weekday of a month, or the last one when n is -1. */
function nthWeekday(year: number, month: number, dow: number, n: number): Day {
  if (n === -1) {
    const last = new Date(Date.UTC(year, month, 0, 12));
    last.setUTCDate(last.getUTCDate() - ((last.getUTCDay() - dow + 7) % 7));
    return last.toISOString().slice(0, 10);
  }
  const first = new Date(Date.UTC(year, month - 1, 1, 12));
  first.setUTCDate(1 + ((dow - first.getUTCDay() + 7) % 7) + (n - 1) * 7);
  return first.toISOString().slice(0, 10);
}
const fixed = (year: number, month: number, date: number): Day => `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;

/**
 * US federal holidays (5 U.S.C. 6103). "honor" days (remembrance and civil-rights days) get a respectful post with
 * no sales push; "celebrate" days may invite customers in.
 */
export function federalHolidays(year: number): Holiday[] {
  return [
    { key: 'new-year', name: 'New Year’s Day', day: fixed(year, 1, 1), mood: 'celebrate' },
    { key: 'mlk', name: 'Martin Luther King Jr. Day', day: nthWeekday(year, 1, 1, 3), mood: 'honor' },
    { key: 'presidents', name: 'Presidents’ Day', day: nthWeekday(year, 2, 1, 3), mood: 'celebrate' },
    { key: 'memorial', name: 'Memorial Day', day: nthWeekday(year, 5, 1, -1), mood: 'honor' },
    { key: 'juneteenth', name: 'Juneteenth', day: fixed(year, 6, 19), mood: 'honor' },
    { key: 'independence', name: 'Independence Day', day: fixed(year, 7, 4), mood: 'celebrate' },
    { key: 'labor', name: 'Labor Day', day: nthWeekday(year, 9, 1, 1), mood: 'celebrate' },
    { key: 'columbus', name: 'Columbus Day / Indigenous Peoples’ Day', day: nthWeekday(year, 10, 1, 2), mood: 'honor' },
    { key: 'veterans', name: 'Veterans Day', day: fixed(year, 11, 11), mood: 'honor' },
    { key: 'thanksgiving', name: 'Thanksgiving', day: nthWeekday(year, 11, 4, 4), mood: 'celebrate' },
    { key: 'christmas', name: 'Christmas', day: fixed(year, 12, 25), mood: 'celebrate' },
  ];
}

/** Holiday posts go up two days before a "celebrate" holiday (time to plan a visit) and on the day of an "honor" one. */
export const holidayPostDay = (holiday: Holiday): Day => holiday.mood === 'honor' ? holiday.day : addDays(holiday.day, -2);

export type Slot = { day: Day; holiday: Holiday | null };

/**
 * Posting days from `from` through `to` (inclusive). A holiday post takes the place of any regular post within a
 * day of it, so a location never posts twice around a holiday.
 */
export function planSlots(cadence: Cadence, from: Day, to: Day, holidays: boolean): Slot[] {
  const years = [...new Set([from.slice(0, 4), to.slice(0, 4)].map(Number))];
  const holidayDays = holidays ? years.flatMap(federalHolidays).map((holiday) => ({ holiday, day: holidayPostDay(holiday) })).filter(({ day }) => day >= from && day <= to) : [];
  const near = (day: Day) => holidayDays.some((entry) => Math.abs(dayNumber(entry.day) - dayNumber(day)) <= 1);
  const slots: Slot[] = holidayDays.map(({ holiday, day }) => ({ day, holiday }));
  for (let day = from; day <= to; day = addDays(day, 1)) if (postsOn(cadence, day) && !near(day)) slots.push({ day, holiday: null });
  return slots.sort((a, b) => a.day.localeCompare(b.day));
}

/** Google post links get campaign tags so the client's analytics can tell post visits apart. Existing tags are kept. */
export function taggedLink(url: string, content: string): string {
  try {
    const link = new URL(url);
    if (link.protocol !== 'https:') return url;
    const set = (key: string, value: string) => { if (!link.searchParams.has(key)) link.searchParams.set(key, value); };
    set('utm_source', 'google'); set('utm_medium', 'organic'); set('utm_campaign', 'gbp_post');
    set('utm_content', content.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'post');
    return link.toString();
  } catch { return url; }
}
