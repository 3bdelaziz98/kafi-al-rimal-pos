/** Extracts a human-readable message from an unknown thrown value. */
export function getErrorMessage(e: unknown, fallback = "حدث خطأ غير متوقع"): string {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === "string" && e) return e;
  return fallback;
}
