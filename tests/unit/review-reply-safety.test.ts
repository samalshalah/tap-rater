import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn(), buildEmailHtml: (v: unknown) => JSON.stringify(v), getCustomerReplyToEmail: () => "support@taprater.com" }));
import { sendClientFailureAlerts } from "@/lib/client-failures";
import { matchesReview, reviewStatus } from "@/components/account/google-live-review-model";

const automation = readFileSync("src/lib/google-business/live-review-automation.ts", "utf8");
const workspaces = readFileSync("src/lib/google-business/live-review-workspaces.ts", "utf8");

describe("review reply safety", () => {
  it("treats older reviews queued after the cutover as work, even if queued during the first import", () => {
    expect(automation).toContain("old_reply_requested_at>${REVIEW_TASK_CUTOVER_AT}::timestamptz");
    expect(automation).not.toContain("old_reply_requested_at>${activationAt}");
  });

  it("sends other failed posts to the capped recovery path instead of leaving them stuck", () => {
    expect(automation).toContain("scheduled_at=NULL,schedule_failures=schedule_failures+1,last_publish_error=");
    // Recovery only picks failures 1-4 and does a live Google read first, so it cannot loop or duplicate.
    expect(automation).toContain("r.schedule_failures BETWEEN 1 AND 4");
    // Locations without an open publish alert recover too; an open alert only adds a 5-minute cooldown.
    expect(automation).toContain("LEFT JOIN review_worker_alerts a ON a.business_id=r.business_id AND a.stage='publish' AND a.resolved_at IS NULL");
    expect(automation).toContain("(a.updated_at IS NULL OR a.updated_at<now()-interval '5 minutes')");
  });

  it("counts a failed recovery check toward the retry ceiling", () => {
    expect(automation).toMatch(/catch\{await reviewWorkerFailure\(sql,String\(row\.business_id\),'publish',true\);await sql`UPDATE google_live_reviews SET schedule_failures=schedule_failures\+1/);
  });

  it("emails only big issues", async () => {
    const sql = vi.fn().mockResolvedValue([]);
    await sendClientFailureAlerts(sql as never, vi.fn());
    const query = sql.mock.calls[0][0].join("?");
    expect(query).toContain("code<>'review_ai_allowance'");
    expect(query).toContain("source='background' AND code NOT IN ('heatmap_result')");
    expect(query).toContain("http_status>=500 AND (path LIKE '/api/checkout%' OR occurrences>=3)");
  });

  it("shows a review edited on Google after approval as finished, not as work", () => {
    const edited = { id: "r", data: { starRating: "FIVE", comment: "New text" }, draft: "Thanks!", version: 3, approved_version: 2, publish_state: "idle", google_edited_at: "2026-11-28T17:00:00Z", old_reply_requested_at: "2026-11-20T00:00:00Z" } as never;
    const workspace = { enabled: true, connected: true, ai_consent: true } as never;
    expect(reviewStatus(edited, workspace)).toBe("edited");
    expect(matchesReview(edited, "tasks", workspace)).toBe(false);
    expect(matchesReview(edited, "drafts", workspace)).toBe(false);
    expect(matchesReview(edited, "all", workspace)).toBe(true);
    // A real reply later posted on Google still shows as replied.
    expect(reviewStatus({ ...(edited as object), data: { starRating: "FIVE", reviewReply: { comment: "Hi" } } } as never, workspace)).toBe("replied");
  });

  it("handles edits found during import: approved replies finish, unposted autopilot drafts are rewritten", () => {
    expect(workspaces).toContain("google_edited_at=CASE WHEN");
    expect(workspaces).toContain("AND google_live_reviews.approved_version IS NOT NULL THEN now() ELSE google_live_reviews.google_edited_at END");
    expect(workspaces).toContain("AND google_live_reviews.approved_version IS NULL AND google_live_reviews.draft_generated_at IS NOT NULL");
    expect(workspaces).toContain("(EXCLUDED.data->>'starRating') IN ('FOUR','FIVE')) THEN '' ELSE google_live_reviews.draft END");
    expect(workspaces.match(/THEN 'edited'/g)?.length).toBe(3);
  });
});
