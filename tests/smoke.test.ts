import { describe, expect, it } from "vitest";

describe("arnés de pruebas", () => {
  it("expone las variables de entorno de test", () => {
    expect(process.env.DATABASE_URL).toBe("file:./test.db");
    expect(process.env.SESSION_SECRET!.length).toBeGreaterThanOrEqual(32);
  });
});
