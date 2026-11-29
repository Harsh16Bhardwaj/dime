import { existsSync } from "node:fs";
if (!process.env.VERCEL && existsSync(".env.operator"))
  process.loadEnvFile(".env.operator");
export const isOperator = (id: string | undefined) =>
  !!id &&
  (process.env.DIME_OPERATOR_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .includes(id);
