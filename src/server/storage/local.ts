import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

const UPLOAD_ROOT = path.join(process.cwd(), ".uploads");

export function localObjectPath(key: string): string {
  const root = path.resolve(UPLOAD_ROOT);
  const full = path.resolve(root, key);
  if (full !== root && !full.startsWith(`${root}${path.sep}`)) {
    throw new Error("Unsafe media key.");
  }
  return full;
}

export async function writeLocalObject(
  key: string,
  data: Buffer,
): Promise<void> {
  const full = localObjectPath(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function readLocalObject(key: string): Promise<Buffer | null> {
  try {
    return await readFile(localObjectPath(key));
  } catch {
    return null;
  }
}
