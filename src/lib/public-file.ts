import { readFile } from "node:fs/promises";
import path from "node:path";

/** Reads a text file from public/. */
export async function readPublicFile(file: string): Promise<string> {
  return readFile(path.join(process.cwd(), "public", file), "utf8");
}
