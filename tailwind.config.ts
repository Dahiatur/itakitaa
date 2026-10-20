import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        cream: "#FFF8EF",
        paper: "#FFFDF9",
        ink: "#1D1B16",
        muted: "#6B6257",
        line: "#E7DCCB",
        brand: {
          DEFAULT: "#0F6B5A",
          dark: "#0B4F43",
          soft: "#E4F2EE",
        },
        accent: {
          DEFAULT: "#C96A3D",
          soft: "#FAE8DD",
        },
        danger: {
          DEFAULT: "#B42318",
          soft: "#FDECEA",
        },
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "Noto Sans Bengali",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(29, 27, 22, 0.04), 0 8px 24px rgba(29, 27, 22, 0.06)",
      },
      borderRadius: {
        xl2: "1.25rem",
      },
    },
  },
  plugins: [],
};

export default config;
