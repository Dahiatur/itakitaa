import { afterEach, describe, expect, it, vi } from "vitest";
import { sendWithBulkSmsBd, toBdInternational } from "@/lib/sms/provider";

function fakeFetch(status: number, body: string) {
  return vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch & {
    mock: { calls: [string, RequestInit][] };
  };
}

describe("BulkSMSBD provider", () => {
  afterEach(() => {
    delete process.env.BULKSMSBD_API_KEY;
    delete process.env.BULKSMSBD_SENDER_ID;
  });

  it("turns local numbers into 880 format", () => {
    expect(toBdInternational("01712345678")).toBe("8801712345678");
    expect(toBdInternational("+8801712345678")).toBe("8801712345678");
    expect(() => toBdInternational("01212345678")).toThrow();
  });

  it("posts the code and accepts response_code 202", async () => {
    process.env.BULKSMSBD_API_KEY = "key-123";
    process.env.BULKSMSBD_SENDER_ID = "8809612345678";
    const fetchImpl = fakeFetch(200, JSON.stringify({ response_code: 202, success_message: "ok" }));

    await sendWithBulkSmsBd({ to: "01712345678", text: "123456 is your code" }, fetchImpl);

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://bulksmsbd.net/api/smsapi");
    const body = new URLSearchParams(String(init.body));
    expect(body.get("api_key")).toBe("key-123");
    expect(body.get("senderid")).toBe("8809612345678");
    expect(body.get("number")).toBe("8801712345678");
    expect(body.get("message")).toBe("123456 is your code");
  });

  it("throws a readable error on a gateway error code", async () => {
    process.env.BULKSMSBD_API_KEY = "key-123";
    process.env.BULKSMSBD_SENDER_ID = "8809612345678";
    const fetchImpl = fakeFetch(200, JSON.stringify({ response_code: 1007 }));

    await expect(
      sendWithBulkSmsBd({ to: "01712345678", text: "x" }, fetchImpl),
    ).rejects.toThrow(/1007: insufficient balance/);
  });

  it("refuses to send without credentials", async () => {
    await expect(
      sendWithBulkSmsBd({ to: "01712345678", text: "x" }, fakeFetch(200, "{}")),
    ).rejects.toThrow(/BULKSMSBD_API_KEY/);
  });
});
