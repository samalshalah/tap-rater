import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SetupChecklist, setupSteps } from "@/components/account/needs-you";

const none = { scanned: false, reviewed: false, scheduled: false, firstPost: false };

describe("first-time setup checklist", () => {
  it("leads with the next step to do and says how far along the client is", () => {
    const html = renderToStaticMarkup(<SetupChecklist steps={setupSteps({ ...none, scanned: true }, 0)} onOpen={() => {}} />);
    expect(html).toContain("Get set up");
    expect(html).toContain("2 of 5 done");
    expect(html).toContain("Untick anything you don&#x27;t offer");
    expect(html).toContain("Open AI settings");
    expect(html).not.toContain("The AI learns your services");
  });

  it("points at the waiting post for the last step, and disappears when everything is done", () => {
    const last = setupSteps({ scanned: true, reviewed: true, scheduled: true, firstPost: false }, 2);
    expect(last.find((step) => !step.done)).toMatchObject({ key: "post", action: undefined, detail: expect.stringContaining("waiting below") });
    expect(renderToStaticMarkup(<SetupChecklist steps={setupSteps({ scanned: true, reviewed: true, scheduled: true, firstPost: true }, 0)} onOpen={() => {}} />)).toBe("");
  });
});
