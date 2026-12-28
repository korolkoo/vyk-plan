const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/**
 * Encontra o usuário pelo nome ou e-mail, ignorando acentos ("vithoria" = "Vithória").
 * Retorna undefined se ninguém corresponder, para nunca lançar na conta da pessoa errada.
 */
export function findUserByParam<T extends { name: string; email: string }>(
  users: T[],
  param: string
): T | undefined {
  const search = normalize(param);
  if (!search) return undefined;
  return users.find(
    (u) => normalize(u.name).includes(search) || normalize(u.email).includes(search)
  );
}
