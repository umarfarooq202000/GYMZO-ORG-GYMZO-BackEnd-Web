import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import type { App } from "supertest/types.js";

import { AppModule } from "../src/app.module.js";
import { OtpSender } from "../src/auth/otp-sender.js";
import { configureApp } from "../src/configure-app.js";
import { PrismaService } from "../src/database/prisma.service.js";

describe("Phone sign-in (e2e)", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let phone: string;
  const send = vi.fn<(phone: string, code: string) => Promise<void>>();

  beforeEach(async () => {
    send.mockReset().mockResolvedValue();
    // A unique number per test keeps runs independent of existing data.
    phone = `+999${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 900 + 100)}`;

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(OtpSender)
      .useValue({ send })
      .compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterEach(async () => {
    await prisma.otpCode.deleteMany({ where: { phone } });
    await prisma.user.deleteMany({ where: { phone } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const requestCode = () => http().post("/api/auth/otp/request").send({ phone });
  const verify = (code: string) => http().post("/api/auth/otp/verify").send({ phone, code });
  const sentCode = () => send.mock.lastCall![1];
  const wrongCode = () => (sentCode() === "000000" ? "111111" : "000000");
  const ageCodes = (data: { createdAt?: Date; expiresAt?: Date }) =>
    prisma.otpCode.updateMany({ where: { phone }, data });

  it("reports health to guests", async () => {
    await http().get("/api/health").expect(200, { status: "ok" });
  });

  it("signs up, updates the profile and logs out", async () => {
    await requestCode().expect(200);
    const signedIn = await verify(sentCode()).expect(200);
    expect(signedIn.body).toMatchObject({ phone, name: null, gyms: [] });

    const setCookie = signedIn.get("Set-Cookie")![0]!;
    expect(setCookie).toMatch(/HttpOnly/);
    const cookie = setCookie.split(";")[0]!;

    await http()
      .patch("/api/users/me")
      .set("Cookie", cookie)
      .send({ name: " Asha ", phone: "+10000000000" })
      .expect(200);
    const me = await http().get("/api/users/me").set("Cookie", cookie).expect(200);
    expect(me.body).toMatchObject({ phone, name: "Asha" });

    await http().post("/api/auth/logout").set("Cookie", cookie).expect(204);
    await http().get("/api/users/me").set("Cookie", cookie).expect(401);
  });

  it("returns the same account on the next sign-in", async () => {
    await requestCode().expect(200);
    const first = await verify(sentCode()).expect(200);
    await ageCodes({ createdAt: new Date(Date.now() - 2 * 60_000) });
    await requestCode().expect(200);
    const second = await verify(sentCode()).expect(200);
    expect(second.body.id).toBe(first.body.id);
  });

  it("blocks guests from account routes", async () => {
    await http().get("/api/users/me").expect(401);
    await http().get("/api/users/me").set("Cookie", "gymzo_session=forged").expect(401);
  });

  it("rejects invalid phone numbers", async () => {
    await http().post("/api/auth/otp/request").send({ phone: "98765" }).expect(400);
    expect(send).not.toHaveBeenCalled();
  });

  it("accepts a code only once", async () => {
    await requestCode().expect(200);
    const results = await Promise.all([verify(sentCode()), verify(sentCode())]);
    expect(results.map((result) => result.status).sort((a, b) => a - b)).toEqual([200, 401]);
  });

  it("rejects an expired code", async () => {
    await requestCode().expect(200);
    await ageCodes({ expiresAt: new Date(Date.now() - 1000) });
    await verify(sentCode()).expect(401);
  });

  it("locks a code after five wrong attempts", async () => {
    await requestCode().expect(200);
    for (let attempt = 0; attempt < 5; attempt++) await verify(wrongCode()).expect(401);
    await verify(sentCode()).expect(401);
  });

  it("sends one code when requests arrive together", async () => {
    const results = await Promise.all([requestCode(), requestCode()]);
    expect(results.map((result) => result.status).sort((a, b) => a - b)).toEqual([200, 429]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("allows only configured origins", async () => {
    const allowed = await http().get("/api/health").set("Origin", "http://localhost:3000");
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    const other = await http().get("/api/health").set("Origin", "http://evil.test");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
