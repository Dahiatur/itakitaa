/**
 * Turns a display name into a URL-friendly slug. Names written in Bengali fall
 * back to "tutor"; the caller appends a numeric suffix if that is taken.
 */
export function slugify(input: string): string {
  const slug = input
    .normalize("NFKD")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");

  if (!slug) return "tutor";
  return slug.slice(0, 48).replace(/-+$/g, "") || "tutor";
}

export function slugCandidate(base: string, attempt: number): string {
  if (attempt <= 1) return base;
  return `${base}-${attempt}`;
}

/**
 * Pure helper so the choosing logic is testable. `isTaken` should be a cheap
 * lookup (in production, one indexed query per attempt).
 */
export function chooseUniqueSlug(
  base: string,
  isTaken: (candidate: string) => boolean,
  maxAttempts = 20,
): string {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const candidate = slugCandidate(base, attempt);
    if (!isTaken(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}
