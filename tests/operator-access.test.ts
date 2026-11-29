import { it, expect, vi } from "vitest";
import { operatorRoute } from "../server/operator";
import type { Store } from "../server/store";
it("rejects guests and regular accounts before accessing analytics or flags", async () => {
  vi.stubEnv("DIME_OPERATOR_IDS", "operator-id");
  try {
    for (const [id, status] of [
      [undefined, 401],
      ["ordinary-user", 403],
    ] as const) {
      const replies: { status: number; data: unknown }[] = [];
      await operatorRoute(
        {} as Store,
        "/api/ops/flags",
        "POST",
        { operator: true },
        id,
        new URLSearchParams(),
        (status, data) => replies.push({ status, data }),
      );
      expect(replies[0].status).toBe(status);
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
