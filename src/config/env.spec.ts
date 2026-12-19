import { validateEnv } from "./env.js";

const valid = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  OTP_SECRET: "x".repeat(32),
};

describe("validateEnv", () => {
  it("applies defaults and splits origins", () => {
    const env = validateEnv({ ...valid, WEB_ORIGINS: "http://a.test, http://b.test" });
    expect(env.PORT).toBe(4000);
    expect(env.WEB_ORIGINS).toEqual(["http://a.test", "http://b.test"]);
  });

  it("rejects a short OTP secret", () => {
    expect(() => validateEnv({ ...valid, OTP_SECRET: "short" })).toThrow(/OTP_SECRET/);
  });

  it("refuses to log OTP codes in production", () => {
    expect(() => validateEnv({ ...valid, NODE_ENV: "production" })).toThrow(/SMS provider/);
  });
});
