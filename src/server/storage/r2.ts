import { createHash, createHmac } from "crypto";
import { getR2Config } from "@/lib/env";
import { maxBytesFor, type UploadKind } from "@/lib/upload-rules";

/**
 * Cloudflare R2 speaks the S3 POST policy API. Signing the policy here avoids
 * pulling the whole AWS SDK into the app for two upload buttons.
 */
export type R2PostPolicy = {
  uploadUrl: string;
  fields: Record<string, string>;
  key: string;
  publicUrl: string;
};

function hmac(key: Buffer | string, value: string): Buffer {
  return createHmac("sha256", key).update(value, "utf8").digest();
}

function amzDateString(date: Date): string {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

export function buildR2PostPolicy(input: {
  key: string;
  contentType: string;
  kind: UploadKind;
  /** Overrides the size cap for the kind (class materials, D067). */
  maxBytes?: number;
  now?: Date;
}): R2PostPolicy {
  const config = getR2Config();
  const now = input.now ?? new Date();
  const amzDate = amzDateString(now);
  const dateStamp = amzDate.slice(0, 8);
  const credential = `${config.accessKeyId}/${dateStamp}/auto/s3/aws4_request`;
  const expiresInSeconds = 15 * 60;
  const expiration = new Date(
    now.getTime() + expiresInSeconds * 1000,
  ).toISOString();

  const policy = {
    expiration,
    conditions: [
      { bucket: config.bucket },
      ["eq", "$key", input.key],
      { "x-amz-algorithm": "AWS4-HMAC-SHA256" },
      { "x-amz-credential": credential },
      { "x-amz-date": amzDate },
      { "Content-Type": input.contentType },
      ["content-length-range", 1, input.maxBytes ?? maxBytesFor(input.kind)],
    ],
  };

  const encodedPolicy = Buffer.from(JSON.stringify(policy), "utf8").toString(
    "base64",
  );

  const signingKey = hmac(
    hmac(
      hmac(hmac(`AWS4${config.secretAccessKey}`, dateStamp), "auto"),
      "s3",
    ),
    "aws4_request",
  );
  const signature = createHmac("sha256", signingKey)
    .update(encodedPolicy, "utf8")
    .digest("hex");

  const host = `${config.accountId}.r2.cloudflarestorage.com`;

  return {
    uploadUrl: `https://${host}/${config.bucket}`,
    fields: {
      key: input.key,
      "Content-Type": input.contentType,
      "x-amz-algorithm": "AWS4-HMAC-SHA256",
      "x-amz-credential": credential,
      "x-amz-date": amzDate,
      policy: encodedPolicy,
      "x-amz-signature": signature,
    },
    key: input.key,
    publicUrl: `${config.publicBaseUrl}/${input.key}`,
  };
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function encodeKey(key: string): string {
  return key.split("/").map(encodeURIComponent).join("/");
}

export type PresignGetInput = {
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
export function presignGet(input: PresignGetInput): string {
  const amzDate = amzDateString(input.now);
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/${input.region}/s3/aws4_request`;

  const params: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${input.accessKeyId}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(input.expiresInSeconds),
    "X-Amz-SignedHeaders": "host",
    ...input.extraParams,
  };
  const query = Object.keys(params)
    .sort()
    .map((name) => `${rfc3986(name)}=${rfc3986(params[name])}`)
    .join("&");

  const canonicalRequest = [
    "GET",
    input.path,
    query,
    `host:${input.host}\n`,
    "host",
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

/**
 * A time-limited, signed GET link for one R2 object. Class materials are only
 * ever handed out this way, never by their public URL (D067).
 */
export function buildR2SignedGetUrl(input: {
  key: string;
  expiresInSeconds: number;
  /** Sets Content-Disposition so the download keeps its name. */
  downloadName?: string;
  now?: Date;
}): string {
  const config = getR2Config();
  return presignGet({
    host: `${config.accountId}.r2.cloudflarestorage.com`,
    path: `/${config.bucket}/${input.key.split("/").map(rfc3986).join("/")}`,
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
