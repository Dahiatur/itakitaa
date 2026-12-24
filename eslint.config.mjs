import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  ...nextVitals,
  {
    ignores: [".next/**", ".open-next/**", "node_modules/**", "next-env.d.ts", ".claude/**"],
  },
];

export default eslintConfig;
