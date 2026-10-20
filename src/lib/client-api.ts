export type ApiFieldErrors = Record<string, string>;

export type ApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: { code: string; message: string; fields?: ApiFieldErrors };
    };

async function sendJson<T>(
  method: "POST" | "PATCH" | "DELETE",
  url: string,
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const payload = (await response.json().catch(() => null)) as
      | ApiResult<T>
      | null;

    if (!payload) {
      return {
        ok: false,
        error: {
          code: "BAD_RESPONSE",
          message: "We couldn't read the server's reply. Please try again.",
        },
      };
    }

    return payload;
  } catch {
    return {
      ok: false,
      error: {
        code: "NETWORK_ERROR",
        message:
          "We couldn't reach itakitaa. Check your connection and try again.",
      },
    };
  }
}

export function postJson<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  return sendJson<T>("POST", url, body);
}

export function patchJson<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  return sendJson<T>("PATCH", url, body);
}

export function deleteJson<T>(url: string): Promise<ApiResult<T>> {
  return sendJson<T>("DELETE", url);
}
