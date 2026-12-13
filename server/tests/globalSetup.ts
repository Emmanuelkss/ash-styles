import { execSync } from "node:child_process";

/** Migrates and seeds the test database once per run. */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgresql://ash:ash@localhost:5432/ash_styles_test";
  if (!/test/i.test(url)) throw new Error(`Refusing to run tests on a database whose name has no "test" in it: ${url}`);
  const env = { ...process.env, DATABASE_URL: url, JWT_SECRET: "test-secret-test-secret-test-secret-0123456789", ADMIN_EMAIL: "", ADMIN_PASSWORD: "" };
  execSync("npx prisma migrate deploy", { env, stdio: "ignore" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "ignore" });
}
