/**
 * The visitor's address, for rate limits only.
 *
 * Cloudflare adds the real address to the end of `x-forwarded-for`, after
 * anything the visitor sent, so the first entry can be faked there. Its own
 * `cf-connecting-ip` header can't be. On Vercel it is the other way round:
 * Vercel sets `x-forwarded-for`, and `cf-connecting-ip` could be faked (D100).
 */
export function clientIp(
  header: (name: string) => string | null | undefined,
  cloudflare: boolean = process.env.DEPLOY_TARGET === "cloudflare",
): string | null {
  if (cloudflare) return header("cf-connecting-ip")?.trim() || null;
  const forwarded = header("x-forwarded-for")?.split(",")[0].trim();
  return forwarded || header("x-real-ip") || null;
}
