import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { postsSentence } from "@/components/account/post-agent-panel";
import { ProfileAgentControls, replySentence } from "@/components/account/review-automation-controls";
import { defaultAgentSettings } from "@/lib/post-agent/agent";

const location = { id: "b1", connected: true, ai_consent: true, auto_enabled: true, auto_four: true, auto_five: true, draft_low_stars: false, profile_ai_enabled: true, settings_version: 3 };

describe("AI settings in plain words", () => {
  it("says what the post agent does", () => {
    const on = { ...defaultAgentSettings, enabled: true, cadence: "three_a_week" as const, postHour: 10, timeZone: "America/New_York" as const, approval: "approve" as const, holidays: true, industryDays: true, shoppingDays: false };
    expect(postsSentence(on, true)).toBe("Writes 3 posts a week (Mon, Wed, Fri) at 10:00 AM Eastern, plus holidays and awareness days. You approve each one before it goes to Google.");
    expect(postsSentence({ ...on, shoppingDays: true, approval: "auto_48h" }, true)).toBe("Writes 3 posts a week (Mon, Wed, Fri) at 10:00 AM Eastern, plus holidays, awareness days and shopping days. Each one goes to Google unless you edit or skip it within 48 hours.");
    expect(postsSentence({ ...on, holidays: false, industryDays: false, cadence: "weekly", postHour: 14 }, true)).toBe("Writes 1 post a week at 2:00 PM Eastern. You approve each one before it goes to Google.");
    expect(postsSentence({ ...on, enabled: false }, false)).toMatch(/Scan your website below first/);
  });

  it("says what happens with review replies", () => {
    expect(replySentence(location)).toBe("Replies to 4–5-star reviews are written and posted automatically. Reviews with 1–3 stars are left for you to answer.");
    expect(replySentence({ ...location, auto_four: false, draft_low_stars: true })).toBe("Replies to 5-star reviews are written and posted automatically. Reviews with 1–3 stars get a draft for you to check.");
    expect(replySentence({ ...location, auto_enabled: false })).toMatch(/^Nothing is posted automatically/);
    expect(replySentence({ ...location, ai_consent: false })).toBe("AI replies are off. Turn them on in Reviews.");
  });

  it("shows profile suggestions and review replies as rows with their own switch and link", () => {
    const html = renderToStaticMarkup(<ul><ProfileAgentControls location={location} onSaved={async () => {}} onReview={() => {}} /></ul>);
    expect(html).toContain('role="switch"');
    expect(html).toContain("Profile suggestions");
    expect(html).toContain("See suggestions");
    expect(html).toContain('href="/account/reviews?location=b1"');
    expect(html.match(/<li/g)).toHaveLength(2);
  });
});
