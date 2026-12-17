import { expect, it } from "vitest";
import { presignGet } from "@/server/storage/r2";
it("matches the AWS SigV4 presigned URL example", () => {
  const url = presignGet({ host: "examplebucket.s3.amazonaws.com", path: "/test.txt", region: "us-east-1",
    accessKeyId: "AKIAIOSFODNN7EXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    expiresInSeconds: 86400, now: new Date("2013-05-24T00:00:00Z") });
  expect(url.split("X-Amz-Signature=")[1]).toBe("aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404");
});
