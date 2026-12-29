// vyk-plan/utils/calendar.ts
// Contas do calendário, sem depender da tela.

import type { CalendarEvent } from "@/actions/calendario";

export interface CalendarCell {
  isoDate: string;
  day: number;
  isCurrentMonth: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Dias da grade do mês (1 a 12), completando a primeira e a última semana. */
export function buildMonthCells(year: number, month: number): CalendarCell[] {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const total = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  return Array.from({ length: total }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1, index - firstWeekday + 1));
    return {
      isoDate: `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`,
      day: date.getUTCDate(),
      isCurrentMonth: date.getUTCMonth() === month - 1,
    };
  });
}

/** Mês seguinte ou anterior, virando o ano quando precisa. */
export function shiftMonth(yearMonth: string, delta: number): string {
  const [year, month] = yearMonth.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
}

/** Entradas e saídas, sem repetir compra no cartão e fatura. */
export function getEventTotals(events: CalendarEvent[]) {
  let incomeCents = 0;
  let expenseCents = 0;
  let pendingCents = 0;
  for (const event of events) {
    if (!event.amountCents || event.excludeFromTotal) continue;
    if (event.type === "income") {
      incomeCents += event.amountCents;
    } else {
      expenseCents += event.amountCents;
      if (event.status === "pending") pendingCents += event.amountCents;
    }
  }
  return { incomeCents, expenseCents, pendingCents, netCents: incomeCents - expenseCents };
}

/** Valor curto para caber no dia: 72000 -> "720" · 1250000 -> "12,5k" */
export function formatCompactMoney(cents: number): string {
  const value = Math.abs(cents) / 100;
  if (value >= 10_000) {
    return `${(value / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k`;
  }
  return Math.max(1, Math.round(value)).toLocaleString("pt-BR");
}
