import { and, eq, inArray, isNull, like, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  cardInvoices,
  creditCards,
  transactions,
  weddingInstallments,
  weddingItems,
} from "@/lib/db/schema";
import { addDaysToIsoDate, getLocalTodayDateString } from "@/utils/dates";
import { getInvoiceTotals, isCardPurchase } from "@/utils/finance";
import type { DueReminder } from "@/utils/reminders";

/**
 * O que a pessoa precisa pagar hoje e amanhã: contas pendentes, faturas de cartão
 * e parcelas do casamento (estas valem para os dois).
 */
export async function getDueReminders(userId: string): Promise<DueReminder[]> {
  const today = getLocalTodayDateString();
  const dates = [today, addDaysToIsoDate(today, 1)];

  const [bills, invoices, installments] = await Promise.all([
    db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.type, "expense"),
          eq(transactions.status, "pending"),
          inArray(transactions.date, dates)
        )
      ),
    db
      .select({ invoice: cardInvoices, cardName: creditCards.name })
      .from(cardInvoices)
      .innerJoin(creditCards, eq(cardInvoices.creditCardId, creditCards.id))
      .where(and(eq(creditCards.userId, userId), inArray(cardInvoices.dueDate, dates))),
    db
      .select({
        id: weddingInstallments.id,
        amountCents: weddingInstallments.amountCents,
        dueDate: weddingInstallments.dueDate,
        itemName: weddingItems.name,
      })
      .from(weddingInstallments)
      .innerJoin(weddingItems, eq(weddingInstallments.itemId, weddingItems.id))
      .where(and(isNull(weddingInstallments.paidAt), inArray(weddingInstallments.dueDate, dates))),
  ]);

  const invoiceTxs =
    invoices.length > 0
      ? await db
          .select()
          .from(transactions)
          .where(
            and(
              eq(transactions.userId, userId),
              or(
                inArray(transactions.invoiceId, invoices.map((i) => i.invoice.id)),
                like(transactions.id, "tx_pay_%")
              )
            )
          )
      : [];

  const reminders: DueReminder[] = [
    // A compra no cartão é paga com a fatura, que já entra logo abaixo
    ...bills
      .filter((tx) => !isCardPurchase(tx))
      .map((tx) => ({
        id: tx.id,
        title: tx.description,
        amountCents: tx.amountCents,
        dueDate: tx.date,
        isToday: tx.date === today,
      })),
    ...invoices
      .map(({ invoice, cardName }) => ({
        id: invoice.id,
        title: `Fatura do ${cardName}`,
        amountCents: getInvoiceTotals(invoice, cardName, invoiceTxs).outstandingCents,
        dueDate: invoice.dueDate,
        isToday: invoice.dueDate === today,
      }))
      .filter((item) => item.amountCents > 0),
    ...installments.map((inst) => ({
      id: inst.id,
      title: `${inst.itemName} (casamento)`,
      amountCents: inst.amountCents,
      dueDate: inst.dueDate,
      isToday: inst.dueDate === today,
    })),
  ];

  return reminders.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
