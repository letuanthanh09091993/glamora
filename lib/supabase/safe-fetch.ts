/** True when an error is a network / fetch failure (offline, DNS, CORS). */
export function isFetchFailure(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const message = "message" in err ? String((err as { message?: string }).message) : "";
  const name = "name" in err ? String((err as { name?: string }).name) : "";
  return (
    name === "AuthRetryableFetchError" ||
    name === "TypeError" ||
    message.includes("Failed to fetch") ||
    message.includes("fetch failed") ||
    message.includes("NetworkError")
  );
}
