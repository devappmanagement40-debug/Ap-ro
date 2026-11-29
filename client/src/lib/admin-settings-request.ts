import { ApiNetworkError, fetchApi, isTransportError } from "./api-network-error";
import { apiRequest } from "./queryClient";

export function settingsMatch(
  actual: Record<string, unknown>,
  expected: Record<string, unknown>,
): boolean {
  const entries = Object.entries(expected).filter(([, value]) => value !== undefined);
  return entries.length > 0 && entries.every(([key, value]) =>
    Object.prototype.hasOwnProperty.call(actual, key) && String(actual[key]) === String(value),
  );
}

export async function saveAdminSettings(data: Record<string, unknown>): Promise<void> {
  try {
    const response = await apiRequest("POST", "/api/admin/settings", data);
    const result = await response.json().catch(() => { throw new ApiNetworkError(true); });
    if (result?.success !== true) throw new ApiNetworkError(true);
  } catch (error) {
    if (!isTransportError(error)) throw error;
    // Only read back, never repeat the POST. Confirm every submitted value,
    // not just one field, before treating an interrupted response as success.
    try {
      const response = await fetchApi("/api/admin/settings", {
        credentials: "include",
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) {
        const actual = await response.json();
        const expected = typeof data.key === "string" && Object.keys(data).length === 2 && "value" in data
          ? { [data.key]: data.value }
          : data;
        if (actual && typeof actual === "object" && settingsMatch(actual, expected)) return;
      }
    } catch {
      // A failed verification is not evidence that the original write failed.
    }
    throw new ApiNetworkError(true);
  }
}
