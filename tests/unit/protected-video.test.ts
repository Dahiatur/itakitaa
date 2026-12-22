import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";
import { describe, expect, it } from "vitest";

/** Videos must not offer a download: every player goes through ProtectedVideo. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sources(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

describe("video players", () => {
  it("uses no plain <video> outside ProtectedVideo", () => {
    const plain = sources(join(process.cwd(), "src"))
      .filter((file) => !file.endsWith("ProtectedVideo.tsx"))
      .filter((file) => /<video\b/.test(readFileSync(file, "utf8")));
    expect(plain.map((file) => relative(process.cwd(), file))).toEqual([]);
  });
});
