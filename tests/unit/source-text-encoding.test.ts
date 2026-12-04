import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// UTF-8 text read back as Windows-1252 turns "·" into "Â·" and "—" into "â€”". Shoppers then see garbled characters.
const garbled = /Â[ -¿]|â€|â„¢|Ã[\u0080-¿]/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx?|json|css)$/.test(name) ? [path] : [];
  });
}

describe("site text encoding", () => {
  it("has no garbled characters in site code or data", () => {
    const bad = files("src").filter((path) => garbled.test(readFileSync(path, "utf8")));
    expect(bad).toEqual([]);
  });
});
