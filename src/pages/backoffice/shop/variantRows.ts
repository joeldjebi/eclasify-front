export interface VariantRow {
  /** Identifiant local stable (clé React) */
  key: string;
  /** Présent si la variante existe déjà côté serveur */
  id?: string;
  name: string;
  price: number | string;
  isActive: boolean;
}

let counter = 0;
export const newVariantKey = () => `v${Date.now()}-${counter++}`;
