// vyk-plan/utils/history.ts
// Filtros e totais do histórico de movimentações.

import type { HistoryEntry } from "@/types/types";
import { addDaysToIsoDate } from "./dates";
import { getCashFlowTotals, isCardPurchase, sumCents } from "./finance";

export type HistoryPeriod = "30d" | "90d" | "year" | "all" | "custom";
export type HistoryKind = "all" | "income" | "expense" | "transfer";

export interface HistoryFilters {
  search: string;
  kind: HistoryKind;
  period: HistoryPeriod;
  /** Usados só no período "custom" */
  from: string;
  to: string;
  /** "account:<id>", "card:<id>" ou vazio para tudo */
  origin: string;
  categoryId: string;
  status: "all" | "paid" | "pending";
}

export const DEFAULT_FILTERS: HistoryFilters = {
  search: "",
  kind: "all",
  period: "30d",
  from: "",
  to: "",
  origin: "",
  categoryId: "",
  status: "all",
};

/** Limites do período. Fora do "custom", vai só até hoje; as pendentes incluem o que ainda vai vencer. */
export function getPeriodRange(filters: HistoryFilters, today: string): { from: string; to: string } {
  const to = filters.status === "pending" ? "" : today;
  switch (filters.period) {
    case "30d":
      return { from: addDaysToIsoDate(today, -29), to };
    case "90d":
      return { from: addDaysToIsoDate(today, -89), to };
    case "year":
      return { from: `${today.slice(0, 4)}-01-01`, to };
    case "all":
      return { from: "", to };
    case "custom":
      return { from: filters.from, to: filters.to };
  }
}

export function getOrigin(origin: string): { accountId: string | null; cardId: string | null } {
  const [kind, ...rest] = origin.split(":");
  const id = rest.join(":");
  return { accountId: kind === "account" ? id : null, cardId: kind === "card" ? id : null };
}

/** Texto sem acento e em minúsculas, para "agua" encontrar "Água" */
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Para onde o dinheiro andou, visto de uma conta: transferência recebida é entrada. */
export function getDirection(entry: HistoryEntry, accountId: string | null): HistoryEntry["type"] {
  if (entry.type !== "transfer" || !accountId) return entry.type;
  return entry.transferToAccountId === accountId ? "income" : "expense";
}

/**
 * Aplica os filtros. `searchText` devolve o texto pesquisável de cada linha
 * (descrição, categoria, conta), que depende dos nomes carregados na tela.
 */
export function filterHistory(
  entries: HistoryEntry[],
  filters: HistoryFilters,
  today: string,
  searchText: (entry: HistoryEntry) => string
): HistoryEntry[] {
  const { from, to } = getPeriodRange(filters, today);
  const { accountId, cardId } = getOrigin(filters.origin);
  const words = normalizeText(filters.search).split(/\s+/).filter(Boolean);

  return entries.filter((entry) => {
    if ((from && entry.date < from) || (to && entry.date > to)) return false;
    if (filters.kind !== "all" && entry.type !== filters.kind) return false;
    if (filters.status !== "all" && entry.status !== filters.status) return false;
    if (filters.categoryId && entry.categoryId !== filters.categoryId) return false;
    if (cardId && entry.creditCardId !== cardId) return false;
    if (accountId && entry.transferToAccountId !== accountId) {
      // A compra no cartão não mexe na conta, mesmo quando guarda a conta que paga a fatura
      if (entry.bankAccountId !== accountId || isCardPurchase(entry)) return false;
    }
    if (words.length === 0) return true;
    const text = normalizeText(searchText(entry));
    return words.every((word) => text.includes(word));
  });
}

/** Entradas, saídas e transferências já pagas. Com uma conta escolhida, transferência conta como entrada ou saída. */
export function getHistoryTotals(entries: HistoryEntry[], accountId: string | null) {
  const paid = entries.filter((e) => e.status === "paid");
  if (accountId) {
    return {
      incomeCents: sumCents(paid.filter((e) => getDirection(e, accountId) === "income")),
      expenseCents: sumCents(paid.filter((e) => getDirection(e, accountId) === "expense")),
      transferCents: 0,
    };
  }
  const { incomePaidCents, expensePaidCents } = getCashFlowTotals(paid);
  return {
    incomeCents: incomePaidCents,
    expenseCents: expensePaidCents,
    transferCents: sumCents(paid.filter((e) => e.type === "transfer")),
  };
}

/** Saldo de uma conta no fim de cada dia com movimentação. Usa tudo, sem os filtros da tela. */
export function getDailyBalances(
  account: { id: string; initialBalanceCents: number },
  entries: HistoryEntry[]
): Map<string, number> {
  const changes = new Map<string, number>();
  for (const entry of entries) {
    if (entry.status !== "paid") continue;
    let change = 0;
    if (entry.bankAccountId === account.id) {
      change += entry.type === "income" ? entry.amountCents : -entry.amountCents;
    }
    if (entry.type === "transfer" && entry.transferToAccountId === account.id) change += entry.amountCents;
    changes.set(entry.date, (changes.get(entry.date) ?? 0) + change);
  }

  let balance = account.initialBalanceCents;
  const balances = new Map<string, number>();
  for (const date of [...changes.keys()].sort()) {
    balance += changes.get(date) ?? 0;
    balances.set(date, balance);
  }
  return balances;
}
