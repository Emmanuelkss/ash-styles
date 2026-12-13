import { defineConfig } from "vitest/config";

// Tests run against a separate database (never the real one): it is migrated and seeded before the run.
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://ash:ash@localhost:5432/ash_styles_test";

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: ["tests/globalSetup.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: "test-secret-test-secret-test-secret-0123456789",
      APP_URL: "http://localhost:5173",
      STRIPE_SECRET_KEY: "sk_test_fake",
      STRIPE_WEBHOOK_SECRET: "whsec_test_fake",
      SMTP_HOST: "",
      DISABLE_JOBS: "true",
      ADMIN_EMAILS: "owner@example.com, second.owner@example.com",
      LOG_LEVEL: process.env.LOG_LEVEL ?? "silent",
    },
  },
});
