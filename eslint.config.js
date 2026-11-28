import js from "@eslint/js";
import tseslint from "typescript-eslint";
export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**", ".server-test/**", ".server-build/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
);
