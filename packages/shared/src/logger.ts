import pino from "pino";

const isDev = process.env["NODE_ENV"] !== "production";

export const logger = pino({
  level: process.env["LOG_LEVEL"] ?? "info",
  transport: isDev
    ? {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "HH:MM:ss",
          ignore: "pid,hostname",
        },
      }
    : undefined,
  base: {
    service: "islamic-qa-ai",
    env: process.env["NODE_ENV"],
  },
  redact: {
    paths: [
      "*.api_key",
      "*.apiKey",
      "*.password",
      "*.token",
      "req.headers.authorization",
    ],
    censor: "[REDACTED]",
  },
});

export function createChildLogger(context: Record<string, unknown>) {
  return logger.child(context);
}
