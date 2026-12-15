// src/security/errors.ts
import { logger } from "./logger.js";

export type SecurityErrorCode =
  | "E_INPUT_INVALID"
  | "E_PATH_FORBIDDEN"
  | "E_SECRET_BLOCKED"
  | "E_PROMPT_INJECTION"
  | "E_RESOURCE_LIMIT"
  | "E_TIMEOUT"
  | "E_AUTH_REQUIRED"
  | "E_AUTH_INVALID";

export class SecurityError extends Error {
  constructor(
    public readonly code: SecurityErrorCode,
    message: string,
    public readonly retryable = false,
  ) {
    super(`${code}: ${message}`);
    this.name = "SecurityError";
  }
}

export interface StructuredError {
  error: {
    code: string;
    message: string;
    retryable: boolean;
  };
}

export function toStructuredError(error: unknown): StructuredError {
  if (error instanceof SecurityError) {
    return {
      error: {
        code: error.code,
        message: error.message,
        retryable: error.retryable,
      },
    };
  }
  return {
    error: {
      code: "E_INTERNAL",
      message: "The operation failed unexpectedly.",
      retryable: false,
    },
  };
}

export type McpToolErrorResult = {
  isError: true;
  content: { type: "text"; text: string }[];
};

export function wrapMcpToolError(error: unknown, eventName = "tool_failed"): McpToolErrorResult {
  const structured = toStructuredError(error);
  logger.warn(eventName, { code: structured.error.code });
  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify(structured) }],
  };
}
