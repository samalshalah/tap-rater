import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/email", () => ({ sendEmail: vi.fn(), buildEmailHtml: (v: unknown) => JSON.stringify(v), getCustomerReplyToEmail: () => "support@taprater.com" }));
import { sendClientFailureAlerts } from "@/lib/client-failures";

const automation = readFileSync("src/lib/google-business/live-review-automation.ts", "utf8");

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
});
