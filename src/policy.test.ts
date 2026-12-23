import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  decideRetry,
  isLimitError,
  normalizeSettings,
  retryDelayMs,
} from "./policy.ts";

const options = { baseDelayMs: 1_000, maxDelayMs: 60_000 };

test("isLimitError detects a 429 status", () => {
  assert.equal(isLimitError({ type: "api_error", message: "nope", status: 429 }), true);
});

test("isLimitError detects limit wording in type", () => {
  assert.equal(isLimitError({ type: "usage limit exceeded", message: "" }), true);
});

test("isLimitError detects limit wording in message", () => {
  assert.equal(isLimitError({ type: "error", message: "Rate limit exceeded, try later" }), true);
});

test("isLimitError ignores ordinary errors", () => {
  assert.equal(isLimitError({ type: "server_error", message: "internal error", status: 500 }), false);
});

test("retryDelayMs grows exponentially from attempt 2", () => {
  assert.equal(retryDelayMs(2, options), 1_000);
  assert.equal(retryDelayMs(3, options), 2_000);
  assert.equal(retryDelayMs(4, options), 4_000);
});

test("retryDelayMs caps at maxDelayMs", () => {
  assert.equal(retryDelayMs(20, options), 60_000);
});

test("retryDelayMs never goes below 1ms", () => {
  assert.equal(retryDelayMs(2, { baseDelayMs: 0, maxDelayMs: 60_000 }), 1);
});

test("decideRetry keeps a longer existing delay", () => {
  const current = { retry: true as const, delay: 5_000 };
  assert.equal(decideRetry(2, current, options), current);
});

test("decideRetry replaces a shorter existing delay", () => {
  assert.deepEqual(decideRetry(4, { retry: true, delay: 500 }, options), { retry: true, delay: 4_000 });
});

test("decideRetry starts from retry:false", () => {
  assert.deepEqual(decideRetry(2, { retry: false }, options), { retry: true, delay: 1_000 });
});

test("normalizeSettings falls back to defaults", () => {
  assert.deepEqual(normalizeSettings(undefined), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings({ enabled: "yes", baseDelayMs: NaN, maxDelayMs: Infinity }), DEFAULT_SETTINGS);
});

test("normalizeSettings clamps delays and keeps max >= base", () => {
  assert.deepEqual(normalizeSettings({ enabled: false, baseDelayMs: 10, maxDelayMs: 1 }), {
    enabled: false,
    baseDelayMs: 1_000,
    maxDelayMs: 1_000,
  });
  assert.deepEqual(normalizeSettings({ baseDelayMs: 9_999_999, maxDelayMs: undefined }), {
    enabled: true,
    baseDelayMs: 3_600_000,
    maxDelayMs: 3_600_000,
  });
  assert.deepEqual(normalizeSettings({ baseDelayMs: 1_999.6, maxDelayMs: 123_456_789 }), {
    enabled: true,
    baseDelayMs: 2_000,
    maxDelayMs: 86_400_000,
  });
});
