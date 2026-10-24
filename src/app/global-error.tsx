/* eslint-disable @next/next/no-html-link-for-pages -- global-error renders outside the root layout, so recovery uses a full page navigation. */
"use client";

/**
 * Last-resort boundary for an error thrown by the root layout itself. Globals
 * may not be available here, so the styles are inline and self-contained.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#FFF8EF",
          color: "#1D1B16",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
          padding: "24px",
        }}
      >
        <main style={{ maxWidth: "34rem" }}>
          <p
            style={{
              margin: 0,
              fontSize: "12px",
              fontWeight: 600,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#6B6257",
            }}
          >
            itakitaa
          </p>
          <h1
            style={{
              margin: "8px 0 0",
              fontSize: "28px",
              lineHeight: 1.2,
              letterSpacing: "-0.02em",
            }}
          >
            The page could not load.
          </h1>
          <p
            style={{
              margin: "12px 0 0",
              fontSize: "15px",
              lineHeight: 1.7,
              color: "#6B6257",
            }}
          >
            That one is on us. Nothing has been charged and no booking was
            changed. Try again, or go back to the home page.
          </p>
          {error.digest ? (
            <p style={{ margin: "12px 0 0", fontSize: "12px", color: "#6B6257" }}>
              Reference: {error.digest}
            </p>
          ) : null}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "12px",
              marginTop: "24px",
            }}
          >
            <button
              type="button"
              onClick={reset}
              style={{
                minHeight: "44px",
                padding: "0 18px",
                borderRadius: "12px",
                border: "none",
                background: "#0F6B5A",
                color: "#fff",
                fontSize: "15px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
            <a
              href="/"
              style={{
                minHeight: "44px",
                display: "inline-flex",
                alignItems: "center",
                padding: "0 18px",
                borderRadius: "12px",
                border: "1px solid #E7DCCB",
                background: "#fff",
                color: "#1D1B16",
                fontSize: "15px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Go home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
