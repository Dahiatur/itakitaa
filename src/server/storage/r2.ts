import { createHmac } from "crypto";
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
      ["content-length-range", 1, maxBytesFor(input.kind)],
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
