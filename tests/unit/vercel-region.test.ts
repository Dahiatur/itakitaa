import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The database is in Sydney. Without this pin Vercel runs the app in
// Washington, and every database call crosses the world (D092). The cron
// examples are copied over vercel.json, so they must keep it too.
describe("Vercel function region", () => {
  it.each(["vercel.json", "deploy/vercel.cron.pro.json", "deploy/vercel.cron.hobby-daily.json"])(
    "%s runs the app next to the database",
    (file) => {
      expect(JSON.parse(readFileSync(file, "utf8")).regions).toEqual(["syd1"]);
    },
  );

  it("the Cloudflare Worker runs next to the database too (D100)", () => {
    expect(readFileSync("wrangler.jsonc", "utf8")).toContain('"placement": { "region": "aws:ap-southeast-2" }');
  });
});
