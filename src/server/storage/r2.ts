import { createHash, createHmac } from "crypto";
import { getR2Config } from "@/lib/env";

/**
 * Cloudflare R2 speaks the S3 API with query-string (presigned) signing. It
 * does not support S3 POST form uploads, so uploads are presigned PUTs (D083).
 * Signing here avoids pulling the whole AWS SDK into the app.
 */
const UPLOAD_LINK_SECONDS = 15 * 60;

function hmac(key: Buffer | string, value: string): Buffer {
  return createHmac("sha256", key).update(value, "utf8").digest();
}

function amzDateString(date: Date): string {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

export type PresignInput = {
  /** Defaults to GET. */
  method?: "GET" | "PUT";
  /** Extra headers the request must send exactly, beyond host. */
  headers?: Record<string, string>;
  host: string;
  /** Path with the bucket, already URI-encoded, starting with "/". */
  path: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresInSeconds: number;
  extraParams?: Record<string, string>;
  now: Date;
};

function rfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** S3 query-string signing (SigV4). Exported for the AWS test vector. */
export function presignUrl(input: PresignInput): string {
  const amzDate = amzDateString(input.now);
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${input.region}/s3/aws4_request`;

  const headers: [string, string][] = Object.entries({
    ...input.headers,
    host: input.host,
  })
    .map(([name, value]): [string, string] => [name.toLowerCase(), value.trim()])
    .sort(([a], [b]) => (a < b ? -1 : 1));
  const signedHeaders = headers.map(([name]) => name).join(";");

  const params: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${input.accessKeyId}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(input.expiresInSeconds),
    "X-Amz-SignedHeaders": signedHeaders,
    ...input.extraParams,
  };
  const query = Object.keys(params)
    .sort()
    .map((name) => `${rfc3986(name)}=${rfc3986(params[name])}`)
    .join("&");

  const canonicalRequest = [
    input.method ?? "GET",
    input.path,
    query,
    headers.map(([name, value]) => `${name}:${value}\n`).join(""),
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    createHash("sha256").update(canonicalRequest, "utf8").digest("hex"),
  ].join("\n");

  const signingKey = hmac(
    hmac(
      hmac(hmac(`AWS4${input.secretAccessKey}`, dateStamp), input.region),
      "s3",
    ),
    "aws4_request",
  );
  const signature = createHmac("sha256", signingKey)
    .update(stringToSign, "utf8")
    .digest("hex");

  return `https://${input.host}${input.path}?${query}&X-Amz-Signature=${signature}`;
}

function objectLocation(accountId: string, bucket: string, key: string) {
  return {
    host: `${accountId}.r2.cloudflarestorage.com`,
    path: `/${bucket}/${key.split("/").map(rfc3986).join("/")}`,
  };
}

export type R2UploadTicket = {
  uploadUrl: string;
  /** Headers the browser must send with the PUT. */
  headers: Record<string, string>;
};

/**
 * A presigned PUT for one new object. The signature fixes the type and the
 * exact size, and If-None-Match stops the link replacing a file that was
 * already uploaded (for example after it was scanned).
 */
export function buildR2SignedPutUrl(input: {
  bucket: string;
  key: string;
  contentType: string;
  size: number;
  now?: Date;
}): R2UploadTicket {
  const config = getR2Config();
  const headers = { "Content-Type": input.contentType, "If-None-Match": "*" };
  return {
    uploadUrl: presignUrl({
      method: "PUT",
      // The browser sets Content-Length itself; it still has to match.
      headers: { ...headers, "Content-Length": String(input.size) },
      ...objectLocation(config.accountId, input.bucket, input.key),
      region: "auto",
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      expiresInSeconds: UPLOAD_LINK_SECONDS,
      now: input.now ?? new Date(),
    }),
    headers,
  };
}

/**
 * A time-limited, signed GET link for one R2 object. Class materials are only
 * ever handed out this way, from the private bucket (D067, D083).
 */
export function buildR2SignedGetUrl(input: {
  bucket: string;
  key: string;
  expiresInSeconds: number;
  /** Sets Content-Disposition so the download keeps its name. */
  downloadName?: string;
  now?: Date;
}): string {
  const config = getR2Config();
  return presignUrl({
    ...objectLocation(config.accountId, input.bucket, input.key),
    region: "auto",
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    expiresInSeconds: input.expiresInSeconds,
    extraParams: input.downloadName
      ? {
          "response-content-disposition": `attachment; filename*=UTF-8''${rfc3986(input.downloadName)}`,
        }
      : undefined,
    now: input.now ?? new Date(),
  });
}
