// vyk-plan/utils/finance.ts
// Regras de cálculo compartilhadas. Toda tela deve usar estas funções para os totais baterem.
//
// - Saldo e "Despesas pagas" seguem o BANCO: a compra no cartão só sai quando a fatura é paga.
// - Relatórios por categoria seguem o CONSUMO: contam a compra e ignoram o pagamento da fatura.

export interface FinanceTransaction {
  id: string;
  type: string;
  amountCents: number;
  status: string;
  description: string;
  bankAccountId: string | null;
  transferToAccountId: string | null;
  creditCardId: string | null;
  invoiceId: string | null;
  installmentGroupId: string | null;
}

export interface FinanceInvoice {
  id: string;
  creditCardId: string;
  referenceMonth: string;
  closingDate: string;
  status: string;
}

const INVOICE_PAYMENT_PREFIX = "tx_pay_";

/** Id previsível: dois cliques em "Pagar" geram o mesmo id e o banco recusa o segundo. */
export function invoicePaymentId(invoiceId: string, sequence: number): string {
  return `${INVOICE_PAYMENT_PREFIX}${invoiceId}_${sequence}`;
}

export function isInvoicePayment(tx: Pick<FinanceTransaction, "id">): boolean {
  return tx.id.startsWith(INVOICE_PAYMENT_PREFIX);
}

/** Nome para mostrar nas listas. O pagamento é gravado como "Pagamento Fatura Visa (2026-12)". */
export function getEntryTitle(tx: Pick<FinanceTransaction, "id" | "description">): string {
  return isInvoicePayment(tx)
    ? tx.description.replace(/^Pagamento Fatura (.+) \(\d{4}-\d{2}\)$/, "Fatura $1")
    : tx.description;
}

/** O terceiro caso cobre compras cujo cartão foi excluído depois. */
export function isCardPurchase(
  tx: Pick<
    FinanceTransaction,
    "type" | "creditCardId" | "invoiceId" | "installmentGroupId" | "bankAccountId"
  >
): boolean {
  return (
    tx.type === "expense" &&
    Boolean(tx.creditCardId || tx.invoiceId || (tx.installmentGroupId && !tx.bankAccountId))
  );
}

/** Indica se um pagamento pertence à fatura (inclui pagamentos antigos, só com a descrição). */
export function isPaymentOfInvoice(
  tx: Pick<FinanceTransaction, "id" | "description">,
  invoice: Pick<FinanceInvoice, "id" | "referenceMonth">,
  cardName: string
): boolean {
  if (!isInvoicePayment(tx)) return false;
  return (
    tx.id.startsWith(`${INVOICE_PAYMENT_PREFIX}${invoice.id}_`) ||
    tx.description === `Pagamento Fatura ${cardName} (${invoice.referenceMonth})`
  );
}

export function sumCents(items: { amountCents: number }[]): number {
  return items.reduce((sum, item) => sum + item.amountCents, 0);
}

/** Total de compras e quanto ainda falta pagar de uma fatura. */
export function getInvoiceTotals(
  invoice: FinanceInvoice,
  cardName: string,
  txs: FinanceTransaction[]
): { totalCents: number; outstandingCents: number } {
  const totalCents = sumCents(txs.filter((t) => t.invoiceId === invoice.id));
  if (invoice.status === "paid") return { totalCents, outstandingCents: 0 };

  const paidCents = sumCents(
    txs.filter((t) => t.status === "paid" && isPaymentOfInvoice(t, invoice, cardName))
  );
  return { totalCents, outstandingCents: Math.max(0, totalCents - paidCents) };
}

/** Uma fatura não paga aparece como "fechada" depois da data de fechamento. */
export function getInvoiceDisplayStatus(
  invoice: Pick<FinanceInvoice, "status" | "closingDate">,
  today: string
): "open" | "closed" | "paid" {
  if (invoice.status === "paid") return "paid";
  return invoice.closingDate < today ? "closed" : "open";
}

/** Dívida do cartão até a fatura atual: inclui atrasadas e deixa de fora as parcelas futuras. */
export function getCardDueCents(
  cardId: string,
  cardName: string,
  currentReferenceMonth: string,
  invoices: FinanceInvoice[],
  txs: FinanceTransaction[]
): number {
  return invoices
    .filter((i) => i.creditCardId === cardId && i.referenceMonth <= currentReferenceMonth)
    .reduce((sum, i) => sum + getInvoiceTotals(i, cardName, txs).outstandingCents, 0);
}

/** Saldo real de uma conta: saldo inicial + movimentações pagas. */
export function getAccountBalanceCents(
  account: { id: string; initialBalanceCents: number },
  txs: FinanceTransaction[]
): number {
  let balance = account.initialBalanceCents;
  for (const tx of txs) {
    if (tx.status !== "paid") continue;
    if (tx.bankAccountId === account.id) {
      balance += tx.type === "income" ? tx.amountCents : -tx.amountCents;
    }
    if (tx.type === "transfer" && tx.transferToAccountId === account.id) {
      balance += tx.amountCents;
    }
  }
  return balance;
}

/** Entradas, saídas e pendências de um período, na visão do banco. */
export function getCashFlowTotals(txs: FinanceTransaction[]): {
  incomePaidCents: number;
  expensePaidCents: number;
  expensePendingCents: number;
} {
  const bankTxs = txs.filter((t) => !isCardPurchase(t));
  const total = (type: string, status: string) =>
    sumCents(bankTxs.filter((t) => t.type === type && t.status === status));

  return {
    incomePaidCents: total("income", "paid"),
    expensePaidCents: total("expense", "paid"),
    expensePendingCents: total("expense", "pending"),
  };
}

/** Gasto que entra nos relatórios de consumo (por categoria e estabelecimento). */
export function isConsumptionExpense(tx: FinanceTransaction): boolean {
  if (tx.type !== "expense" || isInvoicePayment(tx)) return false;
  return isCardPurchase(tx) || tx.status === "paid";
}

/** Contas onde o dinheiro da reserva do casamento fica guardado. */
export function isSavingsAccount(account: { type: string }): boolean {
  return account.type === "savings" || account.type === "investment";
}

/**
 * Parte da reserva do casamento que está na poupança de uma pessoa.
 * A reserva é uma mesma porcentagem das poupanças dos dois, então as partes
 * somadas dão sempre a reserva inteira, sem descontar duas vezes.
 */
export function getWeddingShareCents(
  reserveCents: number,
  ownSavingsCents: number,
  partnerSavingsCents: number
): number {
  const own = Math.max(0, ownSavingsCents);
  const total = own + Math.max(0, partnerSavingsCents);
  if (reserveCents <= 0 || total === 0) return 0;
  return Math.round((reserveCents * own) / total);
}

/** Soma o saldo atual de uma lista de contas. */
export function sumBalances(accounts: { currentBalanceCents: number }[]): number {
  return accounts.reduce((sum, account) => sum + account.currentBalanceCents, 0);
}

/**
 * Mês (YYYY-MM-01) em que o casamento termina de ser pago, no ritmo dos últimos 3 meses de aportes.
 * null quando já está tudo garantido ou não houve aporte no período.
 */
export function estimatePayoffMonth(
  remainingCents: number,
  entries: { amountCents: number; date: string }[],
  today: string
): string | null {
  if (remainingCents <= 0) return null;
  const [year, month] = today.split("-").map(Number);
  const toKey = (offset: number) => new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 10);
  const start = toKey(-2);
  const recentCents = sumCents(entries.filter((e) => e.date >= start && e.date <= today));
  if (recentCents <= 0) return null;
  const months = Math.ceil(remainingCents / (recentCents / 3));
  return months <= 600 ? toKey(months) : null;
}
