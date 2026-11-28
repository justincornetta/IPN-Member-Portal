import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    "node_modules/**",
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".netlify/**",
    ".qa-guest/**",
    ".qa-news/**",
    ".qa-performance/**",
    ".qa-directory/**",
    ".qa-onboarding/**",
    ".qa-sign-in-before/**",
    ".qa-sign-in-after/**",
    ".qa-member-experience/**",
    ".qa-member-before/**",
    "test-results/**",
    "test-results-performance/**",
    "playwright-report/**",
    ".vercel/**",
  ]),
]);

export default eslintConfig;
