import { defineConfig, globalIgnores } from "eslint/config";
import next from "@next/eslint-plugin-next";
import typescript from "typescript-eslint";

export default defineConfig([
  ...typescript.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { "@next/next": next },
    rules: { ...next.configs.recommended.rules, ...next.configs["core-web-vitals"].rules },
  },
  globalIgnores([".tools/**", ".next/**", "next-env.d.ts", "coverage/**"]),
]);
