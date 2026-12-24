/**
 * Supabase's session pooler (port 5432) allows 15 clients in total, and every
 * warm Vercel function holds one, so a burst of visitors got "max clients
 * reached" errors. In production the app uses the transaction pooler (6543) on
 * the same host, which shares connections between functions. Migrations use
 * DIRECT_URL and are not affected (D095).
 */
export function runtimeDatabaseUrl(
  url: string | undefined,
  production: boolean,
): string | undefined {
  if (!url || !production) return url;
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith(".pooler.supabase.com") || parsed.port !== "5432") {
      return url;
    }
    parsed.port = "6543";
    parsed.searchParams.set("pgbouncer", "true");
    return parsed.toString();
  } catch {
    return url;
  }
}
