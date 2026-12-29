import assert from "node:assert/strict";
import { test } from "node:test";
import type { HistoryEntry } from "../types/types";
import { buildMonthCells, shiftMonth } from "../utils/calendar";
import { estimatePayoffMonth, getAccountBalanceCents, getEntryTitle, invoicePaymentId } from "../utils/finance";
import {
  DEFAULT_FILTERS,
  filterHistory,
  getDailyBalances,
  getDirection,
  getHistoryTotals,
  type HistoryFilters,
} from "../utils/history";

const TODAY = "2026-12-28";

const entry = (data: Partial<HistoryEntry> & Pick<HistoryEntry, "id">): HistoryEntry => ({
  userId: "u",
  type: "expense",
  amountCents: 1000,
  description: "Mercado",
  date: "2026-12-20",
  status: "paid",
  isForecast: false,
  categoryId: null,
  bankAccountId: "corrente",
  creditCardId: null,
  invoiceId: null,
  transferToAccountId: null,
  installmentGroupId: null,
  installmentNumber: null,
  installmentTotal: null,
  recurrenceId: null,
  source: "manual",
  notes: null,
  createdAt: "2026-12-20T12:00:00.000Z",
  ...data,
});

const entries = [
  entry({ id: "salario", type: "income", amountCents: 500000, description: "Salário", date: "2026-12-05" }),
  entry({
    id: "guardar",
    type: "transfer",
    amountCents: 100000,
    description: "Guardar",
    date: "2026-12-06",
    transferToAccountId: "poupanca",
  }),
  entry({ id: "agua", amountCents: 8000, description: "Conta de Água", date: "2026-12-06" }),
  entry({ id: "cartao", amountCents: 20000, description: "Tênis", creditCardId: "visa", invoiceId: "i1" }),
  entry({ id: "pendente", amountCents: 9000, description: "Internet", status: "pending" }),
  entry({ id: "futuro", description: "Parcela", date: "2027-01-20" }),
  entry({ id: "antigo", description: "Livro", date: "2026-03-01" }),
];

const search = (filters: Partial<HistoryFilters>) =>
  filterHistory(entries, { ...DEFAULT_FILTERS, ...filters }, TODAY, (e) => e.description).map((e) => e.id);

test("histórico: período padrão vai de 30 dias atrás até hoje", () => {
  assert.deepEqual(search({}), ["salario", "guardar", "agua", "cartao", "pendente"]);
  assert.ok(search({ period: "all" }).includes("antigo"));
  assert.ok(!search({ period: "all" }).includes("futuro"));
  assert.deepEqual(search({ period: "custom", from: "2027-01-01", to: "" }), ["futuro"]);
});

test("histórico: pendentes incluem o que ainda vai vencer", () => {
  const future = { ...entries[4], id: "vence", date: "2027-01-10" };
  const found = filterHistory([...entries, future], { ...DEFAULT_FILTERS, status: "pending" }, TODAY, () => "");
  assert.deepEqual(found.map((e) => e.id), ["pendente", "vence"]);
});

test("histórico: busca ignora acento e maiúscula", () => {
  assert.deepEqual(search({ search: "agua" }), ["agua"]);
  assert.deepEqual(search({ search: "TENIS" }), ["cartao"]);
});

test("histórico: transferência aparece nas duas contas, como saída em uma e entrada na outra", () => {
  assert.ok(search({ origin: "account:corrente" }).includes("guardar"));
  assert.deepEqual(search({ origin: "account:poupanca" }), ["guardar"]);
  assert.equal(getDirection(entries[1], "corrente"), "expense");
  assert.equal(getDirection(entries[1], "poupanca"), "income");
  assert.equal(getDirection(entries[1], null), "transfer");
});

test("histórico: compra no cartão não entra no extrato da conta nem no total que saiu", () => {
  assert.ok(!search({ origin: "account:corrente" }).includes("cartao"));
  assert.deepEqual(search({ origin: "card:visa" }), ["cartao"]);
  const recent = entries.filter((e) => e.date <= TODAY && e.date >= "2026-12-01");
  assert.deepEqual(getHistoryTotals(recent, null), {
    incomeCents: 500000,
    expenseCents: 8000,
    transferCents: 100000,
  });
  const savings = filterHistory(entries, { ...DEFAULT_FILTERS, origin: "account:poupanca" }, TODAY, () => "");
  assert.deepEqual(getHistoryTotals(savings, "poupanca"), { incomeCents: 100000, expenseCents: 0, transferCents: 0 });
});

test("extrato: o último saldo do dia é igual ao saldo da conta", () => {
  const account = { id: "corrente", initialBalanceCents: 50000 };
  const bankEntries = entries.filter((e) => e.id !== "cartao");
  const balances = getDailyBalances(account, bankEntries);
  assert.equal(balances.get("2026-12-05"), 50000 - 1000 + 500000);
  assert.equal(balances.get("2026-12-06"), 549000 - 100000 - 8000);
  assert.equal([...balances.values()].at(-1), getAccountBalanceCents(account, bankEntries));
});

test("casamento: previsão usa a média dos últimos 3 meses de aportes", () => {
  const fund = [
    { amountCents: 100000, date: "2026-10-10" },
    { amountCents: 200000, date: "2026-12-10" },
    { amountCents: 900000, date: "2026-05-10" },
  ];
  assert.equal(estimatePayoffMonth(250000, fund, TODAY), "2027-03-01");
  assert.equal(estimatePayoffMonth(0, fund, TODAY), null);
  assert.equal(estimatePayoffMonth(250000, [], TODAY), null);
});

test("calendário: grade começa no domingo e o mês vira o ano", () => {
  const cells = buildMonthCells(2026, 12);
  assert.equal(cells.length % 7, 0);
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2027-01", -1), "2026-12");
});

test("pagamento de fatura aparece com nome legível e o resto não muda", () => {
  assert.equal(
    getEntryTitle({ id: invoicePaymentId("i1", 1), description: "Pagamento Fatura Visa Banrisul (2026-12)" }),
    "Fatura Visa Banrisul"
  );
  assert.equal(getEntryTitle({ id: "tx1", description: "Pagamento Fatura Visa (2026-12)" }), "Pagamento Fatura Visa (2026-12)");
});
