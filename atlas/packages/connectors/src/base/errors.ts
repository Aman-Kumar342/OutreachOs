/** Typed error hierarchy so handlers can branch on category, not message. */
export class ConnectorError extends Error {
  readonly connector: string;
  readonly operation: string;
  readonly retriable: boolean;
  readonly cause?: unknown;
  constructor(
    connector: string,
    operation: string,
    message: string,
    opts?: { retriable?: boolean; cause?: unknown },
  ) {
    super(`[${connector}.${operation}] ${message}`);
    this.name = "ConnectorError";
    this.connector = connector;
    this.operation = operation;
    this.retriable = opts?.retriable ?? false;
    this.cause = opts?.cause;
  }
}

export class RateLimitedError extends ConnectorError {
  readonly retryAfterMs?: number;
  constructor(connector: string, operation: string, retryAfterMs?: number, cause?: unknown) {
    super(connector, operation, "rate limited", { retriable: true, cause });
    this.name = "RateLimitedError";
    this.retryAfterMs = retryAfterMs;
  }
}

export class AuthError extends ConnectorError {
  constructor(connector: string, operation: string, message = "authentication failed", cause?: unknown) {
    super(connector, operation, message, { retriable: false, cause });
    this.name = "AuthError";
  }
}

export class BudgetExceededError extends ConnectorError {
  constructor(connector: string, operation: string, message = "org budget cap exceeded") {
    super(connector, operation, message, { retriable: false });
    this.name = "BudgetExceededError";
  }
}
