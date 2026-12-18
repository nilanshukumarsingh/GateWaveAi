export class ProviderToolError extends Error {
  constructor(
    public readonly errorCode: string,
    message: string,
    public readonly statusCode?: number,
    public readonly isTransient = false
  ) {
    super(message);
    this.name = "ProviderToolError";
  }
}

export async function withTransientRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 3,
  baseDelayMs = 250
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const isTransient =
        error instanceof ProviderToolError
          ? error.isTransient
          : error instanceof Error &&
            (error.name === "AbortError" || error.message.includes("ETIMEDOUT"));
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      const delayMs = baseDelayMs * 2 ** (attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}
