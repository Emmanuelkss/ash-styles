import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { app, H, resetData } from "./helpers.js";

beforeEach(async () => {
  await resetData();
  await prisma.user.deleteMany({ where: { email: { in: ["owner@example.com", "someone@example.com"] } } });
});

const signup = (email: string) =>
  request(app).post("/api/auth/register").set(H).send({ fullName: "Owner Test", email, phone: "514 555 0100", password: "Password123" });
const login = (email: string) => request(app).post("/api/auth/login").set(H).send({ email, password: "Password123" });

describe("ADMIN_EMAILS", () => {
  it("does not give admin rights before the email is verified", async () => {
    expect((await signup("owner@example.com")).body.role).toBe("CUSTOMER");
    expect((await login("owner@example.com")).body.role).toBe("CUSTOMER");
  });

  it("makes a listed account admin once its email is verified", async () => {
    await signup("owner@example.com");
    await prisma.user.update({ where: { email: "owner@example.com" }, data: { emailVerifiedAt: new Date() } });
    expect((await login("owner@example.com")).body.role).toBe("ADMIN");
  });

  it("never promotes other accounts", async () => {
    await signup("someone@example.com");
    await prisma.user.update({ where: { email: "someone@example.com" }, data: { emailVerifiedAt: new Date() } });
    expect((await login("someone@example.com")).body.role).toBe("CUSTOMER");
  });
});
