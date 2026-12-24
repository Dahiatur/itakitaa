import { workerContext } from "@/lib/cloudflare";

/**
 * Reads a text file from public/. A Worker has no disk, so it comes from the
 * static assets. The Cloudflare build uses this file in place of
 * `public-file.ts` (next.config.js, D100).
 */
export async function readPublicFile(file: string): Promise<string> {
  // Only the path matters; the assets binding ignores the host.
  const response = await workerContext().env.ASSETS.fetch(
    new URL(`/${file}`, "https://assets.local"),
  );
  if (!response.ok) throw new Error(`Static file ${file} is missing (${response.status}).`);
  return response.text();
}
