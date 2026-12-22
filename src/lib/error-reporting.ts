const MAX_SERIALIZED_LENGTH = 2000;

/**
 * Loaders and server functions throw raw Responses and plain objects (a Supabase
 * `{ message, code, details }`), which String() flattens to "[object Object]".
 */
export function describeThrown(error: unknown): string {
  if (error instanceof Response) {
    return `Response ${error.status}${error.url ? ` at ${error.url}` : ""}`;
  }
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error).slice(0, MAX_SERIALIZED_LENGTH);
  } catch {
    return String(error);
  }
}

/**
 * Where a crash caught by an error boundary goes. It used to be forwarded to the Lovable
 * editor's telemetry; with the app standing on its own there is nowhere external to send it,
 * so it goes to the console. Point this at a real collector when one exists.
 */
export function reportError(error: unknown, context: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  console.error("[SmartMind]", describeThrown(error), {
    route: window.location.pathname,
    ...context,
  });
}
