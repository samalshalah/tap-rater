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

export type HolidayKind = 'federal' | 'shopping' | 'industry';
export type Holiday = { key: string; name: string; day: Day; mood: 'celebrate' | 'honor'; kind?: HolidayKind; postBefore?: number };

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
  const day = (key: string, name: string, date: Day, mood: Holiday['mood']): Holiday => ({ key, name, day: date, mood, kind: 'federal', postBefore: 3 });
  return [
    day('new-year', 'New Year’s Day', fixed(year, 1, 1), 'celebrate'),
    day('mlk', 'Martin Luther King Jr. Day', nthWeekday(year, 1, 1, 3), 'honor'),
    day('presidents', 'Presidents’ Day', nthWeekday(year, 2, 1, 3), 'celebrate'),
    day('memorial', 'Memorial Day', nthWeekday(year, 5, 1, -1), 'honor'),
    day('juneteenth', 'Juneteenth', fixed(year, 6, 19), 'honor'),
    day('independence', 'Independence Day', fixed(year, 7, 4), 'celebrate'),
    day('labor', 'Labor Day', nthWeekday(year, 9, 1, 1), 'celebrate'),
    day('columbus', 'Columbus Day / Indigenous Peoples’ Day', nthWeekday(year, 10, 1, 2), 'honor'),
    day('veterans', 'Veterans Day', fixed(year, 11, 11), 'honor'),
    day('thanksgiving', 'Thanksgiving', nthWeekday(year, 11, 4, 4), 'celebrate'),
    day('christmas', 'Christmas', fixed(year, 12, 25), 'celebrate'),
  ];
}

/** Buying moments (an opt-in setting): posted 5 days ahead so customers can plan a visit or a gift. Big-box and online-only days are left out. */
export function shoppingDays(year: number): Holiday[] {
  const day = (key: string, name: string, date: Day, postBefore = 5): Holiday => ({ key, name, day: date, mood: 'celebrate', kind: 'shopping', postBefore });
  return [
    day('valentines', 'Valentine’s Day', fixed(year, 2, 14)),
    day('mothers-day', 'Mother’s Day', nthWeekday(year, 5, 0, 2)),
    day('fathers-day', 'Father’s Day', nthWeekday(year, 6, 0, 3)),
    day('back-to-school', 'Back to school', nthWeekday(year, 8, 1, 2)),
    day('small-business-saturday', 'Small Business Saturday', addDays(nthWeekday(year, 11, 4, 4), 2), 2),
    day('new-years-eve', 'New Year’s Eve', fixed(year, 12, 31), 2),
  ];
}

export const industries = ['dental', 'medical', 'pet', 'auto', 'fitness'] as const;
export type Industry = typeof industries[number];
const industryWords: Record<Industry, RegExp> = {
  dental: /\b(dentist|dental|orthodont|endodont|periodont|oral surgeon)/i,
  medical: /\b(doctor|physician|medical|clinic|urgent care|chiropract|physical therap|dermatolog|optometr|pediatric|family medicine)/i,
  pet: /\b(pet|dog|cat|groom|veterinar|animal hospital|kennel|boarding)/i,
  auto: /\b(auto repair|car repair|mechanic|tire|oil change|auto body|collision|car wash|auto service)/i,
  fitness: /\b(gym|fitness|yoga|pilates|crossfit|personal train|martial arts)/i,
};
/** The industry a location belongs to, from its Google categories, name and website summary (first match wins). */
export function industryFor(text: string): Industry | null {
  return industries.find((industry) => industryWords[industry].test(text)) ?? null;
}

/** Awareness days and months for the location's industry, so a dentist posts in Children's Dental Health Month, not on Black Friday. */
export function industryDays(year: number, industry: Industry | null): Holiday[] {
  const day = (key: string, name: string, date: Day, postBefore = 0): Holiday => ({ key, name, day: date, mood: 'celebrate', kind: 'industry', postBefore });
  if (industry === 'dental') return [day('childrens-dental-health-month', 'Children’s Dental Health Month', fixed(year, 2, 3)), day('dental-hygiene-month', 'National Dental Hygiene Month', fixed(year, 10, 6))];
  if (industry === 'medical') return [day('mens-health-month', 'Men’s Health Month', fixed(year, 6, 3)), day('immunization-awareness-month', 'National Immunization Awareness Month', fixed(year, 8, 4))];
  if (industry === 'pet') return [day('national-pet-day', 'National Pet Day', fixed(year, 4, 11), 2), day('national-dog-day', 'National Dog Day', fixed(year, 8, 26), 2)];
  if (industry === 'auto') return [day('car-care-month', 'National Car Care Month', fixed(year, 4, 7)), day('fall-car-care-month', 'Fall Car Care Month', fixed(year, 10, 6))];
  if (industry === 'fitness') return [day('fitness-month', 'National Physical Fitness and Sports Month', fixed(year, 5, 5)), day('fitness-day', 'National Fitness Day', nthWeekday(year, 9, 3, 4), 2)];
  return [];
}

/** When a special day's post goes up: on the day for remembrance days, otherwise its lead (federal 3 days, shopping 5). */
export const holidayPostDay = (holiday: Holiday): Day => holiday.mood === 'honor' ? holiday.day : addDays(holiday.day, -(holiday.postBefore ?? 3));

export type SpecialDays = { federal: boolean; shopping?: boolean; industry?: Industry | null };
/**
 * The special-day posts for the years touching from…to. No two land within a day of each other: federal holidays are
 * placed first, then industry and shopping days, which move later (never past the day itself) or are dropped.
 */
export function specialPosts(years: number[], special: SpecialDays): { holiday: Holiday; day: Day }[] {
  const all = years.flatMap((year) => [
    ...(special.federal ? federalHolidays(year) : []), ...industryDays(year, special.industry ?? null), ...(special.shopping ? shoppingDays(year) : []),
  ]);
  const rank: Record<HolidayKind, number> = { federal: 0, industry: 1, shopping: 2 };
  all.sort((a, b) => rank[a.kind ?? 'federal'] - rank[b.kind ?? 'federal'] || a.day.localeCompare(b.day));
  const placed: { holiday: Holiday; day: Day }[] = [];
  for (const holiday of all) {
    for (let day = holidayPostDay(holiday); day <= holiday.day; day = addDays(day, 1)) {
      if (placed.some((entry) => Math.abs(dayNumber(entry.day) - dayNumber(day)) <= 1)) continue;
      placed.push({ holiday, day }); break;
    }
  }
  return placed.sort((a, b) => a.day.localeCompare(b.day));
}

export type Slot = { day: Day; holiday: Holiday | null };

/**
 * Posting days from `from` through `to` (inclusive). A special-day post takes the place of any regular post within a
 * day of it, so a location never posts twice around a holiday. `true` = federal holidays only.
 */
export function planSlots(cadence: Cadence, from: Day, to: Day, special: boolean | SpecialDays): Slot[] {
  const options: SpecialDays = typeof special === 'boolean' ? { federal: special } : special;
  // Next year too: New Year's Day is posted in late December.
  const first = Number(from.slice(0, 4)), last = Number(to.slice(0, 4)) + 1;
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const holidayDays = specialPosts(years, options).filter(({ day }) => day >= from && day <= to);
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
