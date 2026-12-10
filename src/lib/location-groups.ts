import { z } from "zod";
import { liveDb, LiveReviewError } from "./google-business/live-review-core";

/** A client's locations that share posts, such as one practice with two offices. A location is in at most one group. */
export type LocationGroup = { id: string; name: string; locationIds: string[] };
export type LocationGroups = { available: boolean; groups: LocationGroup[] };

export const groupMutation = z.object({
  action: z.literal("setGroup"),
  businessId: z.string().uuid(),
  // groupId joins an existing group, groupName creates one (or joins the one with that name), neither leaves the group.
  groupId: z.string().uuid().optional(),
  groupName: z.string().trim().min(1).max(100).optional(),
}).strict().refine((value) => !(value.groupId && value.groupName), "Choose one group.");
export type GroupMutation = z.infer<typeof groupMutation>;

/** True when the group tables haven't been created yet (supabase/2026-12-10-location-groups.sql). */
export const groupTablesMissing = (error: unknown) => (error as { code?: string })?.code === "42P01";

export async function listLocationGroups(email: string, sql = liveDb()): Promise<LocationGroups> {
  try {
    const rows = await sql`SELECT g.id,g.name,array_agg(b.id ORDER BY b.business_name) AS location_ids
      FROM location_groups g JOIN customers c ON c.id=g.customer_id AND c.account_status='active'
      JOIN location_group_members m ON m.group_id=g.id
      JOIN businesses b ON b.id=m.business_id AND b.customer_id=g.customer_id AND b.status IS DISTINCT FROM 'marketing_removed'
      WHERE lower(c.email)=${email.trim().toLowerCase()}
      GROUP BY g.id,g.name ORDER BY lower(g.name)`;
    return { available: true, groups: rows.map((row) => ({ id: String(row.id), name: String(row.name), locationIds: (row.location_ids as string[]).map(String) })) };
  } catch (error) {
    if (groupTablesMissing(error)) return { available: false, groups: [] };
    throw error;
  }
}

export async function setLocationGroup(email: string, input: GroupMutation, sql = liveDb()) {
  try {
    const [location] = await sql`SELECT b.id,b.customer_id FROM businesses b JOIN customers c ON c.id=b.customer_id
      WHERE b.id=${input.businessId} AND lower(c.email)=${email.trim().toLowerCase()} AND c.account_status='active'
        AND b.status IS DISTINCT FROM 'marketing_removed'`;
    if (!location) throw new LiveReviewError("This location is unavailable. Reload and try again.", 404);
    let groupId: string | null = null;
    if (input.groupName) {
      const [group] = await sql`INSERT INTO location_groups (customer_id,name) VALUES (${location.customer_id},${input.groupName})
        ON CONFLICT (customer_id,(lower(name))) DO UPDATE SET name=location_groups.name RETURNING id`;
      groupId = String(group.id);
    } else if (input.groupId) {
      const [group] = await sql`SELECT id FROM location_groups WHERE id=${input.groupId} AND customer_id=${location.customer_id}`;
      if (!group) throw new LiveReviewError("That group no longer exists. Reload and try again.", 404);
      groupId = String(group.id);
    }
    if (groupId) await sql`INSERT INTO location_group_members (business_id,group_id) VALUES (${input.businessId},${groupId})
      ON CONFLICT (business_id) DO UPDATE SET group_id=excluded.group_id,created_at=now()`;
    else await sql`DELETE FROM location_group_members WHERE business_id=${input.businessId}`;
    // Remove groups left with no locations (not ones created this minute, which another request may be filling).
    await sql`DELETE FROM location_groups g WHERE g.customer_id=${location.customer_id} AND g.created_at<now()-interval '1 minute'
      AND NOT EXISTS (SELECT 1 FROM location_group_members m WHERE m.group_id=g.id)`;
    return { saved: true, groupId };
  } catch (error) {
    if (groupTablesMissing(error)) throw new LiveReviewError("Location groups aren't set up yet.", 503);
    throw error;
  }
}
