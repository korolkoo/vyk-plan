"use server";

import { db } from "@/lib/db";
import {
  cardInvoices,
  creditCards,
  transactions,
  weddingInstallments,
  weddingItems,
} from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { and, eq, inArray, like } from "drizzle-orm";
import { generateForecastsAction } from "@/actions/recorrencias";
import { isCardPurchase, isInvoicePayment, sumCents } from "@/utils/finance";

export type CalendarEventType =
  | "income"
  | "expense"
  | "card_closing"
  | "card_due"
  | "wedding";

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  amountCents?: number;
  type: CalendarEventType;
  status: "pending" | "paid";
  color?: string;
  cardName?: string;
  /** Preenchido em fechamento, vencimento e compra no cartão */
  cardId?: string;
  /** Veio de uma conta fixa */
  isRecurring?: boolean;
  categoryId?: string | null;
  isForecast?: boolean;
  /** Compra no cartão: é quitada junto com a fatura */
  isCardPurchase?: boolean;
  /** Já somado em outro evento do calendário (compra ou pagamento de fatura) */
  excludeFromTotal?: boolean;
}

/**
 * Retorna todos os eventos do calendário para um mês específico:
 * - Transações do usuário (receitas, despesas, transferências)
 * - Dias de fechamento e vencimento de cada cartão de crédito ativo
 * - Parcelas a vencer do Casamento compartilhado
 */
export async function getCalendarEventsAction(
  year: number,
  month: number // 1 a 12
): Promise<CalendarEvent[]> {
  const user = await requireUser();

  const monthStr = `${year}-${String(month).padStart(2, "0")}`;
  const daysInMonth = new Date(year, month, 0).getDate();

  // Garante que previsões do mês (incluindo salário do 5º dia útil) existam
  try {
    await generateForecastsAction(monthStr);
  } catch (e) {
    console.error("Erro ao gerar previsões no calendário:", e);
  }

  const events: CalendarEvent[] = [];

  // 1. Busca cartões do usuário e faturas para cruzar o status de despesas de cartão
  const userCards = await db
    .select()
    .from(creditCards)
    .where(eq(creditCards.userId, user.id));

  const cardIds = userCards.map((c) => c.id);
  const cardMap = new Map(userCards.map((c) => [c.id, c]));

  let allUserInvoices: (typeof cardInvoices.$inferSelect)[] = [];
  if (cardIds.length > 0) {
    allUserInvoices = await db
      .select()
      .from(cardInvoices)
      .where(inArray(cardInvoices.creditCardId, cardIds));
  }
  const invoiceMap = new Map(allUserInvoices.map((i) => [i.id, i]));

  // 2. Transações do Mês (receitas e despesas)
  const userTransactions = await db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, user.id),
        like(transactions.date, `${monthStr}%`)
      )
    );

  for (const tx of userTransactions) {
    if (tx.type === "transfer") continue; // Não polui a grade com transferências internas

    let status: "pending" | "paid" = tx.status as "pending" | "paid";
    let color: string | undefined = undefined;
    let cardName: string | undefined = undefined;

    // Se for uma despesa vinculada a cartão de crédito:
    // A despesa só é considerada efetivamente quitada quando a fatura for paga!
    const cardPurchase = isCardPurchase(tx);
    if (cardPurchase) {
      const card = tx.creditCardId ? cardMap.get(tx.creditCardId) : undefined;
      if (card) {
        color = card.color;
        cardName = card.name;
      }

      if (tx.invoiceId) {
        const inv = invoiceMap.get(tx.invoiceId);
        // Se a fatura não existe ou não está paga, a compra no cartão é pendente
        status = inv?.status === "paid" ? "paid" : "pending";
      } else {
        // Sem fatura atribuída ainda: fatura aberta corrente (pendente)
        status = "pending";
      }
    }

    events.push({
      id: tx.id,
      title: tx.description,
      date: tx.date,
      amountCents: tx.amountCents,
      type: tx.type === "income" ? "income" : "expense",
      status,
      color,
      cardName,
      cardId: tx.creditCardId ?? undefined,
      isRecurring: !!tx.recurrenceId,
      categoryId: tx.categoryId,
      isForecast: tx.isForecast,
      isCardPurchase: cardPurchase,
      excludeFromTotal: cardPurchase || isInvoicePayment(tx),
    });
  }

  // 3. Cartões de Crédito (Fechamento e Vencimento da Fatura no Calendário)
  if (userCards.length > 0) {
    for (const card of userCards) {
      const inv = allUserInvoices.find(
        (i) => i.creditCardId === card.id && i.dueDate.startsWith(monthStr)
      );

      // Data de Fechamento do Cartão no mês
      const safeClosingDay = Math.min(card.closingDay, daysInMonth);
      const closingDate = `${monthStr}-${String(safeClosingDay).padStart(2, "0")}`;

      events.push({
        id: `card_close_${card.id}_${monthStr}`,
        title: `Fatura do ${card.name} fecha`,
        date: closingDate,
        type: "card_closing",
        status: "paid", // informativo
        color: card.color,
        cardName: card.name,
        cardId: card.id,
      });

      // Data de Vencimento da Fatura no mês
      const safeDueDay = Math.min(card.dueDay, daysInMonth);
      const dueDate = inv?.dueDate ?? `${monthStr}-${String(safeDueDay).padStart(2, "0")}`;

      // Calcula valor total da fatura se houver
      let invoiceTotalCents = 0;
      if (inv) {
        const invTxs = await db
          .select({ amountCents: transactions.amountCents })
          .from(transactions)
          .where(eq(transactions.invoiceId, inv.id));
        invoiceTotalCents = sumCents(invTxs);
      }

      events.push({
        id: `card_due_${card.id}_${monthStr}`,
        title: `Fatura do ${card.name}`,
        date: dueDate,
        amountCents: invoiceTotalCents > 0 ? invoiceTotalCents : undefined,
        type: "card_due",
        status: inv?.status === "paid" ? "paid" : "pending",
        color: card.color,
        cardName: card.name,
        cardId: card.id,
      });
    }
  }

  // 4. Parcelas do Casamento Compartilhado
  const installments = await db
    .select({
      id: weddingInstallments.id,
      amountCents: weddingInstallments.amountCents,
      dueDate: weddingInstallments.dueDate,
      paidAt: weddingInstallments.paidAt,
      itemName: weddingItems.name,
    })
    .from(weddingInstallments)
    .innerJoin(weddingItems, eq(weddingInstallments.itemId, weddingItems.id))
    .where(like(weddingInstallments.dueDate, `${monthStr}%`));

  for (const inst of installments) {
    events.push({
      id: inst.id,
      title: inst.itemName,
      date: inst.dueDate,
      amountCents: inst.amountCents,
      type: "wedding",
      status: inst.paidAt ? "paid" : "pending",
    });
  }

  // Ordena por data e título
  return events.sort((a, b) => a.date.localeCompare(b.date));
}
