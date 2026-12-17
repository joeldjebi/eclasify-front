// Saisie du retrait au comptoir : code à 6 caractères (saisi) ou jeton signé (QR).

export const PICKUP_CODE_LENGTH = 6;

/** Saisie du code : majuscules, sans espaces ni tirets (comme le serveur). */
export function normalizePickupCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '');
}

export type PickupPayload = { code: string } | { token: string };

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[A-Za-z0-9_-]{20,}$/i;
const CODE = /^[A-Z0-9]{4,12}$/;

/**
 * Contenu lu dans un QR (ou collé) : le jeton `<idCommande>.<signature>`, éventuellement dans une
 * adresse (`?token=…` ou dernier segment), sinon un code de retrait. null si rien n'est reconnu.
 */
export function parsePickupInput(raw: string): PickupPayload | null {
  const text = raw.trim();
  if (!text) return null;
  if (TOKEN.test(text)) return { token: text };
  try {
    const url = new URL(text);
    const candidate = url.searchParams.get('token') ?? url.pathname.split('/').filter(Boolean).pop() ?? '';
    if (TOKEN.test(candidate)) return { token: candidate };
  } catch {
    // pas une adresse
  }
  const code = normalizePickupCode(text);
  return CODE.test(code) ? { code } : null;
}
