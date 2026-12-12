import { describe, expect, it } from "vitest";
import { withoutButtonLine } from "@/lib/post-agent/agent";

describe("AI post closing line", () => {
  it("drops a last sentence that tells readers to tap the button Google already shows", () => {
    expect(withoutButtonLine("We look forward to seeing you.\n\nTap Learn more to see what’s included.")).toBe("We look forward to seeing you.");
    expect(withoutButtonLine('Come visit us. Tap "Book" below to schedule.')).toBe("Come visit us.");
    expect(withoutButtonLine("Calm care for every pet. To learn more about the services that best suit your pet, tap Learn more")).toBe("Calm care for every pet.");
    expect(withoutButtonLine("Our groomers are ready. Click the Call now button!")).toBe("Our groomers are ready.");
  });

  it("leaves other endings alone", () => {
    expect(withoutButtonLine("A calm bath and a careful cut. Stop by soon!")).toBe("A calm bath and a careful cut. Stop by soon!");
    expect(withoutButtonLine("Book a visit today and tap into calm care.")).toBe("Book a visit today and tap into calm care.");
    expect(withoutButtonLine("Tap Learn more.")).toBe("Tap Learn more.");
  });
});
