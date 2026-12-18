import { afterEach, describe, expect, it } from "vitest";
import { EncoderUnavailableError, getUnencodedDevices, recordEncodedTag } from "@/lib/mobile-admin";

type Query = { text: string; values: unknown[] };
type Sql = NonNullable<Parameters<typeof recordEncodedTag>[3]>;

function fakeSql(answers: (query: Query) => unknown[]) {
  const queries: Query[] = [];
  const sql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = { text: strings.join("?"), values };
    queries.push(query);
    try {
      return Promise.resolve(answers(query));
    } catch (error) {
      return Promise.reject(error);
    }
  }) as unknown as Sql;
  return { sql, queries };
}

const missingColumn = () => {
  throw Object.assign(new Error('column "nfc_locked_at" does not exist'), { code: "42703" });
};
const id = "5b0f6a4e-8f53-4f3a-9c4e-2d8f5b7a1c11";

afterEach(() => {
  delete process.env.NEXT_PUBLIC_SITE_URL;
});

describe("encoder list", () => {
  it("gives each unprogrammed stand its one URL", async () => {
    const { sql, queries } = fakeSql(() => [{ id, device_code: "TR-ABCD1234", product_type: "google_review", label: null, nfc_tag_uid: null, created_at: "2026-12-01T00:00:00Z" }]);
    const [device] = await getUnencodedDevices(sql);
    expect(device).toMatchObject({ id, deviceCode: "TR-ABCD1234", url: "https://taprater.com/r/TR-ABCD1234", tagUid: null });
    expect(queries[0].text).toContain("status = 'unactivated' AND nfc_locked_at IS NULL");
  });

  it("reports the encoder as not set up before DB 3", async () => {
    await expect(getUnencodedDevices(fakeSql(missingColumn).sql)).rejects.toBeInstanceOf(EncoderUnavailableError);
    await expect(recordEncodedTag(id, "04A1B2C3D4E5F6", true, fakeSql(missingColumn).sql)).rejects.toBeInstanceOf(EncoderUnavailableError);
  });
});

describe("recording a tag", () => {
  it("only updates a stand whose tag isn't locked, and never a tag on another stand", async () => {
    const { sql, queries } = fakeSql(() => [{ device_code: "TR-ABCD1234" }]);
    expect(await recordEncodedTag(id, "04A1B2C3D4E5F6", true, sql)).toEqual({ ok: true, deviceCode: "TR-ABCD1234", tagUid: "04A1B2C3D4E5F6", locked: true });
    expect(queries[0].text).toContain("nfc_locked_at IS NULL");
    expect(queries[0].text).toContain("other.nfc_tag_uid");
  });

  it("explains why nothing changed", async () => {
    const locked = fakeSql((query) => (query.text.startsWith("UPDATE") ? [] : [{ nfc_locked_at: "2026-12-18T00:00:00Z" }]));
    expect(await recordEncodedTag(id, "04A1B2C3D4E5F6", true, locked.sql)).toEqual({ ok: false, status: 409, message: "That stand's tag is already locked." });
    const elsewhere = fakeSql((query) => (query.text.startsWith("UPDATE") ? [] : [{ nfc_locked_at: null }]));
    expect(await recordEncodedTag(id, "04A1B2C3D4E5F6", true, elsewhere.sql)).toMatchObject({ status: 409, message: "This tag is already recorded on another stand." });
    const missing = fakeSql(() => []);
    expect(await recordEncodedTag(id, "04A1B2C3D4E5F6", true, missing.sql)).toMatchObject({ status: 404 });
  });

  it("treats the unique index catching a race as the tag being on another stand", async () => {
    const { sql } = fakeSql(() => {
      throw Object.assign(new Error("duplicate key"), { code: "23505" });
    });
    expect(await recordEncodedTag(id, "04A1B2C3D4E5F6", false, sql)).toMatchObject({ ok: false, status: 409 });
  });
});
