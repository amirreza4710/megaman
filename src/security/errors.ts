// src/security/errors.ts
export type SecurityErrorCode =
  | "E_INPUT_INVALID"
  | "E_PATH_FORBIDDEN"
  | "E_SECRET_BLOCKED"
  | "E_PROMPT_INJECTION"
  | "E_TIMEOUT"
  | "E_AUTH_REQUIRED"
  | "E_AUTH_INVALID";

export class SecurityError extends Error {
  constructor(
    public readonly code: SecurityErrorCode,
    message: string,
  ) {
    super(`${code}: ${message}`);
    this.name = "SecurityError";
  }
}
