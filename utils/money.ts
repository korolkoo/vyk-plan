// vyk-plan/utils/money.ts
// Conversão única de texto digitado em centavos (usada por todos os formulários).

/**
 * Converte um valor digitado em centavos. Aceita vírgula ou ponto como decimal:
 * "12,50" e "12.50" -> 1250 · "1.250" e "1.250,00" -> 125000 · "1250.5" -> 125050
 * Retorna null se o texto não for um valor válido.
 */
export function parseMoneyToCents(input: string): number | null {
  const text = input.replace(/R\$|\s/g, "");
  if (!/^-?[\d.,]+$/.test(text) || !/\d/.test(text)) return null;

  const negative = text.startsWith("-");
  const digits = negative ? text.slice(1) : text;

  // O último separador só é decimal se for vírgula ou se tiver 1 ou 2 casas depois dele
  const lastSeparator = Math.max(digits.lastIndexOf(","), digits.lastIndexOf("."));
  const decimals = lastSeparator >= 0 ? digits.slice(lastSeparator + 1) : "";
  const isDecimal =
    lastSeparator >= 0 && (digits[lastSeparator] === "," || decimals.length <= 2);

  const integerPart = (isDecimal ? digits.slice(0, lastSeparator) : digits).replace(/[.,]/g, "");
  const value = Number(`${integerPart || "0"}.${isDecimal ? decimals || "0" : "0"}`);
  if (!Number.isFinite(value)) return null;

  const cents = Math.round(value * 100);
  return negative ? -cents : cents;
}
