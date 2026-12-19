import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";
import { describe, expect, it } from "vitest";

/**
 * Every admin route and page checks a named permission, not only "is an
 * admin" (D079). Roles beyond Owner make the difference: a Support admin
 * must not be able to pay refunds or payouts.
 */

const root = process.cwd();

function filesNamed(dir: string, name: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return filesNamed(path, name);
    return entry === name ? [path] : [];
  });
}

describe("admin permission coverage (D079)", () => {
  const routes = filesNamed(join(root, "src/app/api/admin"), "route.ts");
  const pages = filesNamed(join(root, "src/app/(app)/admin"), "page.tsx");

  it("finds the admin files", () => {
    expect(routes.length).toBeGreaterThan(30);
    expect(pages.length).toBeGreaterThan(25);
  });

  it("checks a permission in every admin API route", () => {
    const missing = routes.filter((file) => {
      const source = readFileSync(file, "utf8");
      return !/requireAdminPermission\("[a-z.]+"\)/.test(source) || /\brequireAdmin\(\)/.test(source);
    });
    expect(missing.map((file) => relative(root, file))).toEqual([]);
  });

  it("checks a permission on every admin page", () => {
    const missing = pages.filter((file) => {
      const source = readFileSync(file, "utf8");
      return !/adminCan\((?:user|admin), "[a-z.]+"\)/.test(source) || /role !== "ADMIN"\) notFound\(\)/.test(source);
    });
    expect(missing.map((file) => relative(root, file))).toEqual([]);
  });
});
