/** Solidité d'un mot de passe : 0 (vide) à 4. Longueur d'abord, puis variété des caractères. */
export function passwordScore(password: string): 0 | 1 | 2 | 3 | 4 {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (variety >= 3) score++;
  if (password.length >= 16 || (password.length >= 12 && variety === 4)) score++;
  if (password.length < 8) return 1;
  return Math.min(4, Math.max(1, score)) as 1 | 2 | 3 | 4;
}
