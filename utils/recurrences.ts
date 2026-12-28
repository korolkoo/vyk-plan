// vyk-plan/utils/recurrences.ts
// Regras para calcular o lançamento que uma recorrência gera em cada mês.

import { countAcademicDaysInMonth, getNthBusinessDay } from "./dates";

export interface RecurrenceRule {
  description: string;
  amountCents: number;
  frequency: string;
  dayOfMonth: number;
  startDate: string;
  endDate: string | null;
  calculationMode: string;
  dailyRateCents: number | null;
  applicableDays: string | null;
  exemptMonths: string | null;
  billingShift: number;
}

const MONTH_NAMES = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
];

/**
 * exemptMonths guarda dois tipos de valor separados por vírgula:
 * "1" = isento todo mês de janeiro · "2026-12" = previsão excluída só nesse mês.
 */
export function parseExemptMonths(value: string | null | undefined): {
  months: number[];
  skipped: string[];
} {
  const tokens = (value ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  return {
    months: tokens.filter((t) => /^\d{1,2}$/.test(t)).map(Number),
    skipped: tokens.filter((t) => /^\d{4}-\d{2}$/.test(t)),
  };
}

export function joinExemptMonths(months: number[], skipped: string[]): string | null {
  return [...months, ...new Set(skipped)].join(",") || null;
}

/** Lançamento previsto da regra em um mês (YYYY-MM), ou null se não houver cobrança. */
export function getForecastForMonth(
  rule: RecurrenceRule,
  yearMonth: string
): { date: string; amountCents: number; description: string } | null {
  const [year, month] = yearMonth.split("-").map(Number);
  const { months, skipped } = parseExemptMonths(rule.exemptMonths);
  if (months.includes(month) || skipped.includes(yearMonth)) return null;
  if (rule.frequency === "yearly" && Number(rule.startDate.split("-")[1]) !== month) return null;

  const daysInMonth = new Date(year, month, 0).getDate();
  const day =
    rule.dayOfMonth === 0
      ? getNthBusinessDay(year, month, 5)
      : Math.min(Math.max(1, rule.dayOfMonth), daysInMonth);
  const date = `${yearMonth}-${String(day).padStart(2, "0")}`;
  if (date < rule.startDate || (rule.endDate && date > rule.endDate)) return null;

  if (rule.calculationMode !== "per_day") {
    return { date, amountCents: rule.amountCents, description: rule.description };
  }

  const weekdays = rule.applicableDays
    ? rule.applicableDays.split(",").map(Number).filter((n) => !Number.isNaN(n))
    : [1, 2, 3, 4];
  // billingShift = 1: a cobrança do mês se refere às aulas do mês anterior
  const reference = new Date(year, month - 1 - (rule.billingShift === 1 ? 1 : 0), 1);
  const days = countAcademicDaysInMonth(
    reference.getFullYear(),
    reference.getMonth() + 1,
    weekdays
  );
  if (days === 0) return null;

  const suffix =
    rule.billingShift === 1
      ? `(Ref. ${MONTH_NAMES[reference.getMonth()]} - ${days} dias)`
      : `(${days} dias)`;
  return {
    date,
    amountCents: days * (rule.dailyRateCents || rule.amountCents),
    description: `${rule.description} ${suffix}`,
  };
}

/** Média mensal da regra nos 12 meses a partir de um mês (usada nas projeções). */
export function getAverageMonthlyCents(rule: RecurrenceRule, fromYearMonth: string): number {
  const [year, month] = fromYearMonth.split("-").map(Number);
  let total = 0;
  for (let i = 0; i < 12; i++) {
    const d = new Date(year, month - 1 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    total += getForecastForMonth(rule, key)?.amountCents ?? 0;
  }
  return Math.round(total / 12);
}
