import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

// Architecture boundary: UI code (app/, components/) may only reach the domain through the
// facade `@/lib/hallway`. The engine, seed and store are private to it. A tripwire test
// (tests/boundary.tripwire.test.ts) plants a violation and asserts this rule fires.
export const BOUNDARY_MESSAGE =
  "UI code must import domain logic only from '@/lib/hallway' (see docs/PLAN.md §3).";

const forbidden = [
  "@/lib/engine",
  "@/lib/engine/*",
  "@/lib/seed",
  "@/lib/store",
  "**/lib/engine",
  "**/lib/engine/*",
  "**/lib/seed",
  "**/lib/store",
];

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: forbidden, message: BOUNDARY_MESSAGE }] },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
  ]),
]);
