import { describe, expect, it } from "vitest";
import { runtimeDatabaseUrl } from "@/lib/database-url";

const session =
  "postgresql://postgres.ref:p%40ss@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres?connection_limit=1&sslmode=require";

describe("runtime database URL (D095)", () => {
  it("moves the live app from the session pooler to the transaction pooler", () => {
    const url = new URL(runtimeDatabaseUrl(session, true)!);
    expect(url.port).toBe("6543");
    expect(url.searchParams.get("pgbouncer")).toBe("true");
    expect(url.searchParams.get("sslmode")).toBe("require");
    expect(url.password).toBe("p%40ss");
  });

  it("leaves development, other hosts and other ports alone", () => {
    expect(runtimeDatabaseUrl(session, false)).toBe(session);
    const local = "postgresql://postgres@127.0.0.1:5432/app";
    expect(runtimeDatabaseUrl(local, true)).toBe(local);
    const already = session.replace(":5432/", ":6543/");
    expect(runtimeDatabaseUrl(already, true)).toBe(already);
    expect(runtimeDatabaseUrl(undefined, true)).toBeUndefined();
  });
});
