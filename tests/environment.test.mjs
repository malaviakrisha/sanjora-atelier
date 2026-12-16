import assert from "node:assert/strict";
import test from "node:test";
import { validateEnvironment } from "../src/server/config.mjs";

const local = { APP_ENV: "local", APP_ORIGIN: "http://127.0.0.1:3000" };
const staging = { APP_ENV: "staging", APP_ORIGIN: "https://preview.example.com" };
const production = { APP_ENV: "production", APP_ORIGIN: "https://shop.example.com" };

test("accepts isolated origins without requiring future integrations", () => {
  for (const env of [local, staging, production]) validateEnvironment(env);
});

test("rejects missing configuration and incompatible origins without echoing input", () => {
  assert.throws(() => validateEnvironment({}), /APP_ENV/);
  assert.throws(() => validateEnvironment({ APP_ENV: "preview" }), /APP_ENV/);
  for (const env of [
    { APP_ENV: "local" },
    { ...local, APP_ORIGIN: staging.APP_ORIGIN },
    { ...production, APP_ORIGIN: "https://127.0.0.1" },
    { ...production, APP_ORIGIN: "https://127.0.0.2" },
    { ...staging, APP_ORIGIN: "https://preview.localhost" },
    { ...staging, APP_ORIGIN: "http://preview.example.com" },
    { ...staging, APP_ORIGIN: "https://private@example.com" },
    { ...production, APP_ORIGIN: "https://shop.example.com/path" },
  ]) {
    assert.throws(() => validateEnvironment(env), { message: "Missing or incompatible APP_ORIGIN for APP_ENV" });
  }
});

test("rejects mismatched payment modes", () => {
  validateEnvironment({ ...staging, RAZORPAY_KEY_ID: "rzp_test_fake" });
  validateEnvironment({ ...production, RAZORPAY_KEY_ID: "rzp_live_fake" });
  for (const env of [local, staging]) {
    assert.throws(() => validateEnvironment({ ...env, RAZORPAY_KEY_ID: "rzp_live_fake" }), /RAZORPAY_KEY_ID/);
  }
  assert.throws(() => validateEnvironment({ ...production, RAZORPAY_KEY_ID: "rzp_test_fake" }), /RAZORPAY_KEY_ID/);
});
