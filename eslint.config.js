import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["build", "node_modules", "*.mjs", "vitest.config.ts", "eslint.config.js"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // The stdout rule: console.log corrupts the stdio JSON-RPC stream. Allow stderr only.
      "no-console": ["error", { allow: ["error", "warn"] }],
    },
  },
  {
    // http.ts logs startup via the stderr logger; no console there either, but allow nothing extra.
    files: ["**/*.test.ts"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },
);
