export class AccessRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function accessRequest<T>(action: string, body?: object): Promise<T> {
  const response = await fetch("/api/ids-access/" + action, body === undefined ? undefined : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new AccessRequestError(response.status, data?.message ?? "Le service de connexion est momentanément indisponible.");
  }
  return data as T;
}

export function accessError(error: unknown) {
  return error instanceof AccessRequestError ? error.message : "Une erreur est survenue. Réessayez.";
}
