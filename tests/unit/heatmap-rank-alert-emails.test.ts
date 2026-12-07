import { describe, expect, it, vi } from 'vitest';
import { rankDropEmail, rankDrops, sendRankDropAlerts } from '@/lib/heatmap-rank-alert-emails';
import type { AlertScan } from '@/lib/heatmap-rank-alerts';

const settings = { keyword: 'dog grooming', size: 3, spacingKm: 1, language: 'en' } as never;
const anchor = { placeId: 'place', latitude: 39.18, longitude: -78.16 };
const scan = (id: string, at: string, ranks: (number | null)[]): AlertScan => ({
  id, period: at.slice(0, 10), submitted_at: at, anchor, tracks: [{ id: 't1', settings }],
  points: ranks.map((rank, index) => ({ trackId: 't1', index, state: 'complete', rank })),
});
const tracks = [{ id: 't1', keyword: 'dog grooming', active: true }];
const now = new Date('2026-12-09T14:00:00Z');
// Top 3 everywhere before, top 3 at 1 of 9 points now: a drop.
const dropped = { tracks, scans: [scan('new', '2026-12-08T10:00:00Z', [1, 5, 5, 5, 5, 5, 5, 5, 5]), scan('old', '2026-12-01T10:00:00Z', [1, 1, 1, 1, 1, 1, 1, 1, 1])] };
const improved = { tracks, scans: [dropped.scans[1], dropped.scans[0]].map((s, i) => ({ ...s, submitted_at: i ? '2026-12-01T10:00:00Z' : '2026-12-08T10:00:00Z' })) };
const location = (over: object = {}) => ({ business_id: 'b1', customer_id: 'c1', business_name: 'Jurassic Bark', email: 'owner@example.com', ...over });
const text = (sql: ReturnType<typeof vi.fn>) => sql.mock.calls.map((c) => c[0].join('?'));

describe('ranking drop email', () => {
  it('lists each drop with a link to that location\'s heat map', () => {
    const email = rankDropEmail([{ businessId: 'b1', name: 'Jurassic Bark', drops: [{ kind: 'top3_down', trackId: 't1', keyword: 'dog grooming', text: 'Your top-3 coverage for “dog grooming” fell from 100% to 11% of the map.' }] }]);
    expect(email.subject).toBe('Ranking drop on Google Maps: Jurassic Bark');
    expect(email.html).toContain('fell from 100% to 11% of the map');
    expect(email.html).toContain('https://taprater.com/account/heatmap?location=b1');
  });
  it('groups several locations under their names', () => {
    const drop = { kind: 'lost_top3' as const, trackId: 't', keyword: 'k', text: 'You no longer show in the top 3.' };
    const email = rankDropEmail([{ businessId: 'b1', name: 'North', drops: [drop] }, { businessId: 'b2', name: 'South', drops: [drop] }]);
    expect(email.subject).toBe('Ranking drops on Google Maps for 2 locations');
    expect(email.html).toContain('North');expect(email.html).toContain('South');
    expect(email.html).toContain('https://taprater.com/account/heatmap"');
  });
  it('never treats an improvement as a drop', () => {
    expect(rankDrops([{ kind: 'top3_up', trackId: 't', keyword: 'k', text: '' }])).toEqual([]);
  });
});

describe('sending ranking drop emails', () => {
  it('claims the scan, then sends one email', async () => {
    const sql = vi.fn().mockResolvedValueOnce([location()]).mockResolvedValueOnce([{ key: 'b1:2026-12-08' }]);
    const send = vi.fn().mockResolvedValue({ sent: true });
    expect(await sendRankDropAlerts(sql as never, now, { send, released: true, snapshot: async () => dropped })).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({ to: 'owner@example.com', delivery: { messageType: 'heatmap_rank_drop', audience: 'customer' } });
    const insert = sql.mock.calls[1];
    expect(insert[0].join('?')).toContain('INSERT INTO local_pro_notices');
    expect(insert.slice(1)).toEqual(['c1', 'rank_drop', 'b1:2026-12-08']);
  });
  it('sends nothing when that scan was already emailed', async () => {
    const sql = vi.fn().mockResolvedValueOnce([location()]).mockResolvedValueOnce([]);
    const send = vi.fn();
    expect(await sendRankDropAlerts(sql as never, now, { send, released: true, snapshot: async () => dropped })).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });
  it('gives the claim back when the email fails, so the next run retries', async () => {
    const sql = vi.fn().mockResolvedValueOnce([location()]).mockResolvedValueOnce([{ key: 'k' }]).mockResolvedValue([]);
    const send = vi.fn().mockResolvedValue({ sent: false, reason: 'missing_api_key' });
    expect(await sendRankDropAlerts(sql as never, now, { send, released: true, snapshot: async () => dropped })).toBe(0);
    expect(text(sql).some((q) => q.includes('DELETE FROM local_pro_notices'))).toBe(true);
  });
  it('ignores improvements and scans older than 8 days', async () => {
    const send = vi.fn();
    const sql = vi.fn().mockResolvedValue([location()]);
    expect(await sendRankDropAlerts(sql as never, now, { send, released: true, snapshot: async () => improved })).toBe(0);
    expect(await sendRankDropAlerts(sql as never, new Date('2026-12-20T14:00:00Z'), { send, released: true, snapshot: async () => dropped })).toBe(0);
    expect(send).not.toHaveBeenCalled();
    expect(text(sql).some((q) => q.includes('INSERT INTO local_pro_notices'))).toBe(false);
  });
  it('sends nothing if the database does not accept the notice yet', async () => {
    const sql = vi.fn().mockResolvedValueOnce([location()]).mockRejectedValueOnce(new Error('violates check constraint'));
    const send = vi.fn();
    await expect(sendRankDropAlerts(sql as never, now, { send, released: true, snapshot: async () => dropped })).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  });
  it('only checks locations whose heat map is available to the owner', async () => {
    const sql = vi.fn().mockResolvedValue([]);
    await sendRankDropAlerts(sql as never, now, { send: vi.fn(), released: false, snapshot: async () => dropped });
    const query = sql.mock.calls[0];
    expect(query[0].join('?')).toContain('c.feature_preview');
    expect(query.slice(1)).toContain(false);
  });
});

describe('opt-in', () => {
  it('only looks at locations whose owner switched on ranking-drop emails', async () => {
    const sql = vi.fn().mockResolvedValue([]);
    await sendRankDropAlerts(sql as never, now, { send: vi.fn(), released: true, snapshot: async () => dropped });
    expect(sql.mock.calls[0][0].join('?')).toContain('JOIN review_email_preferences ep ON ep.business_id=b.id AND ep.customer_id=c.id AND ep.rank_drop');
  });
});
