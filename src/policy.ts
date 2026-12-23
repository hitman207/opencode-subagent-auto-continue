export interface Settings {
  enabled: boolean;
  baseDelayMs: number;
  maxDelayMs: number;
}

export const DEFAULT_SETTINGS: Settings = { enabled: true, baseDelayMs: 30_000, maxDelayMs: 600_000 };

export interface LimitError {
  type: string;
  message: string;
  status?: number;
}

export type RetryDecision = { retry: false } | { retry: true; delay: number };

const LIMIT_PATTERN = /(usage limit|rate limit|quota|free limit|go limit|too many requests)/i;

export function isLimitError(error: LimitError): boolean {
  return error.status === 429 || LIMIT_PATTERN.test(error.type) || LIMIT_PATTERN.test(error.message);
}

export function retryDelayMs(attempt: number, options: Pick<Settings, "baseDelayMs" | "maxDelayMs">): number {
  const exponent = Math.max(0, attempt - 2);
  const delay = options.baseDelayMs * 2 ** exponent;
  return Math.round(Math.min(Math.max(delay, 1), options.maxDelayMs));
}

export function decideRetry(
  attempt: number,
  current: RetryDecision,
  options: Pick<Settings, "baseDelayMs" | "maxDelayMs">,
): RetryDecision {
  const delay = retryDelayMs(attempt, options);
  if (current.retry && current.delay >= delay) return current;
  return { retry: true, delay };
}

export function normalizeSettings(input: unknown): Settings {
  const raw = input !== null && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const baseDelayMs = clampDelay(raw.baseDelayMs, 1_000, 3_600_000, DEFAULT_SETTINGS.baseDelayMs);
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_SETTINGS.enabled,
    baseDelayMs,
    maxDelayMs: clampDelay(raw.maxDelayMs, baseDelayMs, 86_400_000, DEFAULT_SETTINGS.maxDelayMs),
  };
}

function clampDelay(value: unknown, min: number, max: number, fallback: number): number {
  const ms = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(Math.max(ms, min), max);
}
