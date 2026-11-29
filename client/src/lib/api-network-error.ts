export class ApiNetworkError extends Error {
  constructor(readonly isWrite: boolean) {
    super(isWrite
      ? "La connexion a été interrompue. L’enregistrement a peut-être abouti : vérifiez les données avant de réessayer."
      : "Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.");
    this.name = "ApiNetworkError";
  }
}

export function isTransportError(error: unknown): boolean {
  return error instanceof ApiNetworkError
    || (error instanceof TypeError && /fetch|network|load failed|terminated/i.test(error.message))
    || (error instanceof Error && ["NetworkError", "AbortError", "TimeoutError"].includes(error.name));
}

/** Never retry writes automatically: the server may have already committed. */
export async function fetchApi(input: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (error) {
    if (!isTransportError(error)) throw error;
    throw new ApiNetworkError(!["GET", "HEAD"].includes((init.method || "GET").toUpperCase()));
  }
}
