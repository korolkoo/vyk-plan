import assert from "node:assert/strict";
import { test } from "node:test";
import { addDaysToIsoDate, getLocalTodayDateString } from "../utils/dates";
import {
  getAccountBalanceCents,
  getCardDueCents,
  getCashFlowTotals,
  getInvoiceDisplayStatus,
  getInvoiceTotals,
  getWeddingShareCents,
  invoicePaymentId,
  isConsumptionExpense,
  type FinanceTransaction,
} from "../utils/finance";
import { parseMoneyToCents } from "../utils/money";
import {
  getAverageMonthlyCents,
  getForecastForMonth,
  joinExemptMonths,
  parseExemptMonths,
  type RecurrenceRule,
} from "../utils/recurrences";

const tx = (data: Partial<FinanceTransaction>): FinanceTransaction => ({
  id: "tx_1",
  type: "expense",
  amountCents: 0,
  status: "paid",
  description: "",
  bankAccountId: null,
  transferToAccountId: null,
  creditCardId: null,
  invoiceId: null,
  installmentGroupId: null,
  ...data,
});

const invoice = (id: string, referenceMonth: string, status = "open") => ({
  id,
  creditCardId: "card",
  referenceMonth,
  closingDate: `${referenceMonth}-25`,
  status,
});

const rule = (data: Partial<RecurrenceRule>): RecurrenceRule => ({
  description: "Internet",
  amountCents: 10000,
  frequency: "monthly",
  dayOfMonth: 10,
  startDate: "2026-01-01",
  endDate: null,
  calculationMode: "fixed",
  dailyRateCents: null,
  applicableDays: null,
  exemptMonths: null,
  billingShift: 0,
  ...data,
});

test("valor digitado com ponto ou vírgula vira os mesmos centavos", () => {
  const cases: [string, number | null][] = [
    ["12,50", 1250],
    ["12.50", 1250],
    ["12.5", 1250],
    ["1.250", 125000],
    ["1.250,50", 125050],
    ["1250.50", 125050],
    ["1,250.50", 125050],
    ["1.250.000", 125000000],
    ["R$ 45", 4500],
    ["-10,00", -1000],
    ["0,29", 29],
    ["", null],
    ["abc", null],
    [",", null],
  ];
  for (const [input, expected] of cases) assert.equal(parseMoneyToCents(input), expected, input);
});

test("compra no cartão sai do banco uma única vez, no pagamento da fatura", () => {
  const purchase = tx({ id: "a", amountCents: 10000, creditCardId: "card", invoiceId: "i1" });
  const payment = tx({ id: invoicePaymentId("i1", 0), amountCents: 10000, bankAccountId: "acc" });
  const all = [purchase, payment];

  assert.equal(getCashFlowTotals(all).expensePaidCents, 10000);
  assert.equal(getAccountBalanceCents({ id: "acc", initialBalanceCents: 50000 }, all), 40000);
  assert.deepEqual(all.filter(isConsumptionExpense), [purchase]);
});

test("compra de cartão excluído não vira saída do banco", () => {
  const orphan = tx({ amountCents: 5000, installmentGroupId: "ig" });
  assert.equal(getCashFlowTotals([orphan]).expensePaidCents, 0);
});

test("dívida do cartão soma atrasada e atual, sem parcelas futuras", () => {
  const invoices = [invoice("jan", "2027-01"), invoice("nov", "2026-11"), invoice("dez", "2026-12")];
  const txs = [
    tx({ amountCents: 100, creditCardId: "card", invoiceId: "nov" }),
    tx({ amountCents: 200, creditCardId: "card", invoiceId: "dez" }),
    tx({ amountCents: 400, creditCardId: "card", invoiceId: "jan" }),
  ];
  assert.equal(getCardDueCents("card", "Visa", "2026-12", invoices, txs), 300);
});

test("compra depois do pagamento cobra só a diferença", () => {
  const txs = [
    tx({ amountCents: 10000, invoiceId: "i1" }),
    tx({ amountCents: 2500, invoiceId: "i1" }),
    tx({ id: "tx_pay_antigo", amountCents: 10000, description: "Pagamento Fatura Visa (2026-12)" }),
  ];
  assert.deepEqual(getInvoiceTotals(invoice("i1", "2026-12"), "Visa", txs), {
    totalCents: 12500,
    outstandingCents: 2500,
  });
});

test("fatura não paga aparece fechada só depois do fechamento", () => {
  assert.equal(getInvoiceDisplayStatus(invoice("i", "2026-12"), "2026-12-25"), "open");
  assert.equal(getInvoiceDisplayStatus(invoice("i", "2026-12"), "2026-12-26"), "closed");
});

test("transferência move o saldo entre contas sem virar despesa", () => {
  const t = tx({ type: "transfer", amountCents: 700, bankAccountId: "a", transferToAccountId: "b" });
  assert.equal(getAccountBalanceCents({ id: "a", initialBalanceCents: 1000 }, [t]), 300);
  assert.equal(getAccountBalanceCents({ id: "b", initialBalanceCents: 0 }, [t]), 700);
  assert.equal(getCashFlowTotals([t]).expensePaidCents, 0);
});

test("transporte por dia mantém os valores combinados e a isenção", () => {
  const ortolan = rule({
    description: "Transporte Ortolan",
    amountCents: 4500,
    dailyRateCents: 4500,
    calculationMode: "per_day",
    applicableDays: "1,2,3,4",
    exemptMonths: "1,2",
    billingShift: 1,
  });
  assert.equal(getForecastForMonth(ortolan, "2026-11")?.amountCents, 67500);
  assert.equal(getForecastForMonth(ortolan, "2026-12")?.amountCents, 72000);
  assert.equal(getForecastForMonth(ortolan, "2027-01"), null);
  assert.ok(getAverageMonthlyCents(ortolan, "2026-12") > 30000);
});

test("previsão excluída não volta, e só naquele mês", () => {
  const skipped = rule({ exemptMonths: joinExemptMonths([1], ["2026-12", "2026-12"]) });
  assert.equal(skipped.exemptMonths, "1,2026-12");
  assert.equal(getForecastForMonth(skipped, "2026-12"), null);
  assert.equal(getForecastForMonth(skipped, "2027-12")?.amountCents, 10000);
  assert.deepEqual(parseExemptMonths(skipped.exemptMonths), { months: [1], skipped: ["2026-12"] });
});

test("às 22h de Brasília ainda é o mesmo dia", () => {
  assert.equal(getLocalTodayDateString(new Date("2027-01-01T01:00:00Z")), "2026-12-31");
  assert.equal(addDaysToIsoDate("2026-12-31", 1), "2027-01-01");
});

test("reserva do casamento é dividida entre as poupanças sem contar duas vezes", () => {
  const his = getWeddingShareCents(1000000, 6635969, 379516);
  const hers = getWeddingShareCents(1000000, 379516, 6635969);
  assert.equal(his + hers, 1000000);
  assert.ok(hers < 379516);
  assert.equal(getWeddingShareCents(1000000, 0, 0), 0);
  assert.equal(getWeddingShareCents(1000000, -500, 100), 0);
});
