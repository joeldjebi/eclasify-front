export type FeeBearer = "PAYER" | "ORGANIZATION";

/**
 * Frais de service (FA) d'un prix : prix × taux (%), arrondi au franc supérieur, calculé sur le prix.
 * Même règle que l'API (calcul en entiers pour éviter les erreurs de flottants).
 */
export function serviceFeeOf(price: number, ratePercent: number): number {
  if (!(ratePercent > 0)) return 0;
  return Math.floor(
    (Math.round(price) * Math.round(ratePercent * 100) + 9999) / 10000,
  );
}

/** Total payé par le fidèle et net reçu par l'église, selon qui paie les frais. */
export function serviceFeeExample(
  price: number,
  ratePercent: number,
  bearer: FeeBearer,
) {
  const fee = serviceFeeOf(price, ratePercent);
  return {
    fee,
    total: bearer === "PAYER" ? price + fee : price,
    net: bearer === "PAYER" ? price : price - fee,
  };
}
