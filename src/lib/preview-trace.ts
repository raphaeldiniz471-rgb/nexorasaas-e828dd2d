// Dev-only preview instrumentation. No behavior change.
// Usage: tracePreview("source", { ...extra })

const DEV =
  typeof import.meta !== "undefined" &&
  (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV === true;

export function tracePreview(source: string, extra?: Record<string, unknown>): void {
  if (!DEV) return;
  try {
    // eslint-disable-next-line no-console
    console.log(
      `[preview-trace] ${new Date().toISOString()} :: ${source}`,
      extra ?? {},
    );
  } catch {
    /* noop */
  }
}
