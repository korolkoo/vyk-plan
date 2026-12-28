import { and, eq, or, like } from "drizzle-orm";
import { db } from "@/lib/db";
import { cardInvoices, creditCards, transactions } from "@/lib/db/schema";
import { getInvoiceTotals, isInvoicePayment, isPaymentOfInvoice } from "@/utils/finance";
import type { InvoiceDates } from "@/utils/invoices";

type InvoiceRow = typeof cardInvoices.$inferSelect;
type TransactionRow = typeof transactions.$inferSelect;

/**
 * Retorna a fatura do cartão no mês de referência, criando se não existir.
 * O id previsível evita faturas duplicadas quando duas telas carregam juntas.
 */
export async function ensureInvoice(cardId: string, dates: InvoiceDates): Promise<InvoiceRow> {
  const find = () =>
    db
      .select()
      .from(cardInvoices)
      .where(
        and(
          eq(cardInvoices.creditCardId, cardId),
          eq(cardInvoices.referenceMonth, dates.referenceMonth)
        )
      )
      .limit(1);

  const [existing] = await find();
  if (existing) return existing;

  await db
    .insert(cardInvoices)
    .values({
      id: `inv_${cardId}_${dates.referenceMonth}`,
      creditCardId: cardId,
      referenceMonth: dates.referenceMonth,
      closingDate: dates.closingDate,
      dueDate: dates.dueDate,
      status: "open",
    })
    .onConflictDoNothing();

  const [created] = await find();
  if (!created) throw new Error("Não foi possível criar a fatura do cartão.");
  return created;
}

/** Compras da fatura e todos os pagamentos de fatura do usuário. */
export function getInvoiceTransactions(userId: string, invoiceId: string) {
  return db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        or(eq(transactions.invoiceId, invoiceId), like(transactions.id, "tx_pay_%"))
      )
    );
}

/**
 * Recalcula se a fatura está paga comparando compras e pagamentos.
 * Chamar depois de criar, editar ou excluir uma compra ou um pagamento.
 */
export async function syncInvoiceStatus(userId: string, invoiceId: string) {
  const [row] = await db
    .select({ invoice: cardInvoices, cardName: creditCards.name })
    .from(cardInvoices)
    .innerJoin(creditCards, eq(cardInvoices.creditCardId, creditCards.id))
    .where(and(eq(cardInvoices.id, invoiceId), eq(creditCards.userId, userId)))
    .limit(1);
  if (!row) return;

  const txs = await getInvoiceTransactions(userId, invoiceId);
  const { totalCents, outstandingCents } = getInvoiceTotals(
    { ...row.invoice, status: "open" },
    row.cardName,
    txs
  );
  const status = totalCents > 0 && outstandingCents === 0 ? "paid" : "open";

  if (status !== row.invoice.status) {
    await db.update(cardInvoices).set({ status }).where(eq(cardInvoices.id, invoiceId));
  }
}

/** Descobre a fatura afetada por um lançamento, seja ele a compra ou o pagamento. */
export async function findRelatedInvoiceId(tx: TransactionRow): Promise<string | null> {
  if (tx.invoiceId) return tx.invoiceId;
  if (!isInvoicePayment(tx)) return null;

  const rows = await db
    .select({ invoice: cardInvoices, cardName: creditCards.name })
    .from(cardInvoices)
    .innerJoin(creditCards, eq(cardInvoices.creditCardId, creditCards.id))
    .where(eq(creditCards.userId, tx.userId));

  return rows.find((r) => isPaymentOfInvoice(tx, r.invoice, r.cardName))?.invoice.id ?? null;
}
