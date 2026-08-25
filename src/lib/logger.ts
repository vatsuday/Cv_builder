import pino from "pino";

const REDACT = ["password", "passwordHash", "token", "accessToken", "refresh_token", "access_token", "authorization", "apiKey", "ANTHROPIC_API_KEY", "email", "phone"];

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: { paths: REDACT.flatMap((k) => [k, `*.${k}`, `*.*.${k}`]), censor: "[redacted]" },
  base: undefined,
});
