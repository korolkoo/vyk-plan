"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { bankAccounts, cardInvoices, creditCards, transactions } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { and, asc, desc, eq, like, or } from "drizzle-orm";
import { ensureInvoice, getInvoiceTransactions, syncInvoiceStatus } from "@/lib/invoices";
import { assertGoalOwner, createGoalWithdrawal, syncWeddingFundEntry } from "@/lib/transaction-links";
import { calculateInvoiceDates } from "@/utils/invoices";
import { getLocalTodayDateString } from "@/utils/dates";
import {
  getInvoiceDisplayStatus,
  getInvoiceTotals,
  invoicePaymentId,
  isPaymentOfInvoice,
} from "@/utils/finance";
import type { CardInvoiceWithTotal, InvoiceStatus, Transaction } from "@/types/types";

/**
 * Busca todas as faturas de um cartão de crédito específico,
 * ordenadas da mais recente para a mais antiga, com seus totais calculados.
 */
export async function getCardInvoicesAction(
  cardId: string
): Promise<CardInvoiceWithTotal[]> {
  const user = await requireUser();

  // 1. Valida se o cartão pertence ao usuário
  const [card] = await db
    .select()
    .from(creditCards)
    .where(and(eq(creditCards.id, cardId), eq(creditCards.userId, user.id)))
    .limit(1);

  if (!card) {
    throw new Error("Cartão não encontrado.");
  }

  // 2. Busca as faturas do cartão
  const invoices = await db
    .select()
    .from(cardInvoices)
    .where(eq(cardInvoices.creditCardId, cardId))
    .orderBy(asc(cardInvoices.referenceMonth));

  // 3. Busca as compras deste cartão e os pagamentos de fatura
  const cardTransactions = await db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, user.id),
        or(eq(transactions.creditCardId, cardId), like(transactions.id, "tx_pay_%"))
      )
    );

  // 4. Calcula o total e o que falta pagar de cada fatura
  const today = getLocalTodayDateString();
  return invoices.map((inv) => {
    return {
      id: inv.id,
      creditCardId: inv.creditCardId,
      referenceMonth: inv.referenceMonth,
      closingDate: inv.closingDate,
      dueDate: inv.dueDate,
      status: getInvoiceDisplayStatus(inv, today),
      ...getInvoiceTotals(inv, card.name, cardTransactions),
    };
  });
}

/**
 * Busca os detalhes de uma fatura e a lista de compras/lançamentos associados a ela.
 */
export async function getInvoiceDetailsAction(invoiceId: string) {
  const user = await requireUser();

  const [invoice] = await db
    .select()
    .from(cardInvoices)
    .where(eq(cardInvoices.id, invoiceId))
    .limit(1);

  if (!invoice) {
    throw new Error("Fatura não encontrada.");
  }

  const [card] = await db
    .select()
    .from(creditCards)
    .where(and(eq(creditCards.id, invoice.creditCardId), eq(creditCards.userId, user.id)))
    .limit(1);

  if (!card) {
    throw new Error("Cartão não encontrado.");
  }

  // Busca compras vinculadas a esta fatura
  const purchases = await db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, user.id),
        eq(transactions.invoiceId, invoiceId)
      )
    )
    .orderBy(desc(transactions.date));

  const totalCents = purchases.reduce((sum, t) => sum + t.amountCents, 0);

  return {
    invoice: {
      ...invoice,
      status: invoice.status as InvoiceStatus,
      totalCents,
    },
    card,
    purchases: purchases as unknown as Transaction[],
  };
}

/**
 * Registra uma compra parcelada em N vezes no cartão de crédito, distribuindo
 * automaticamente cada parcela na fatura do mês correspondente (com criação automática
 * de faturas futuras se ainda não existirem).
 */
export async function createInstallmentPurchaseAction(data: {
  creditCardId: string;
  description: string;
  totalAmountCents: number;
  installmentsCount: number;
  purchaseDate: string; // YYYY-MM-DD
  categoryId?: string | null;
  linkedGoalId?: string | null;
  notes?: string | null;
}) {
  const user = await requireUser();

  if (!data.description || !data.description.trim()) {
    throw new Error("A descrição da compra é obrigatória.");
  }

  if (!data.totalAmountCents || data.totalAmountCents <= 0) {
    throw new Error("O valor da compra deve ser maior que zero.");
  }

  const count = Math.max(1, Math.min(48, Math.round(data.installmentsCount || 1)));

  // 1. Busca o cartão
  const [card] = await db
    .select()
    .from(creditCards)
    .where(and(eq(creditCards.id, data.creditCardId), eq(creditCards.userId, user.id)))
    .limit(1);

  if (!card) {
    throw new Error("Cartão não encontrado.");
  }

  if (data.linkedGoalId) await assertGoalOwner(data.linkedGoalId, user.id);

  const installmentGroupId = "ig_" + Math.random().toString(36).substring(2, 10);

  // Divisão dos centavos entre as parcelas
  const baseInstallmentCents = Math.floor(data.totalAmountCents / count);
  const remainderCents = data.totalAmountCents - baseInstallmentCents * count;

  // 2. Itera para criar cada parcela e vincular à sua fatura
  for (let i = 1; i <= count; i++) {
    const monthOffset = i - 1;
    const dates = calculateInvoiceDates(
      data.purchaseDate,
      card.closingDay,
      card.dueDay,
      monthOffset
    );

    const { id: targetInvoiceId } = await ensureInvoice(card.id, dates);

    // A primeira parcela absorve os centavos restantes da dízima
    const amountCents = i === 1 ? baseInstallmentCents + remainderCents : baseInstallmentCents;

    const txId = "tx_parc_" + Math.random().toString(36).substring(2, 10);
    const itemDescription =
      count > 1
        ? `${data.description.trim()} (${i}/${count})`
        : data.description.trim();

    const date = i === 1 ? data.purchaseDate : dates.closingDate;

    await db.insert(transactions).values({
      id: txId,
      userId: user.id,
      type: "expense",
      amountCents,
      description: itemDescription,
      date,
      status: "paid", // Compra já efetuada no cartão
      isForecast: false,
      categoryId: data.categoryId || null,
      creditCardId: card.id,
      invoiceId: targetInvoiceId,
      installmentGroupId,
      installmentNumber: count > 1 ? i : null,
      installmentTotal: count > 1 ? count : null,
      source: "manual",
      notes: data.notes?.trim() || null,
    });

    const created = { id: txId, amountCents, date, description: itemDescription };
    if (data.categoryId) {
      await syncWeddingFundEntry({ ...created, categoryId: data.categoryId });
    }
    if (data.linkedGoalId) await createGoalWithdrawal(data.linkedGoalId, created);

    // Se a fatura já estava paga, volta a ficar em aberto pela diferença
    await syncInvoiceStatus(user.id, targetInvoiceId);
  }

  revalidatePath("/cartoes");
  revalidatePath("/financas");
  revalidatePath("/");

  return { success: true, installmentGroupId };
}

/**
 * Quita uma fatura de cartão de crédito:
 * - Altera o status da fatura para 'paid'.
 * - Cria um lançamento de débito na conta bancária informada (ou na conta vinculada ao cartão).
 */
export async function payInvoiceAction(
  invoiceId: string,
  paymentAccountId: string
) {
  const user = await requireUser();

  const [invoice] = await db
    .select()
    .from(cardInvoices)
    .where(eq(cardInvoices.id, invoiceId))
    .limit(1);

  if (!invoice) {
    throw new Error("Fatura não encontrada.");
  }

  const [card] = await db
    .select()
    .from(creditCards)
    .where(and(eq(creditCards.id, invoice.creditCardId), eq(creditCards.userId, user.id)))
    .limit(1);

  if (!card) {
    throw new Error("Cartão não encontrado.");
  }

  const [paymentAccount] = await db
    .select({ id: bankAccounts.id })
    .from(bankAccounts)
    .where(and(eq(bankAccounts.id, paymentAccountId), eq(bankAccounts.userId, user.id)))
    .limit(1);

  if (!paymentAccount) {
    throw new Error("Conta bancária não encontrada.");
  }

  // 1. Calcula quanto ainda falta pagar
  const txs = await getInvoiceTransactions(user.id, invoiceId);
  const { outstandingCents } = getInvoiceTotals(invoice, card.name, txs);

  if (outstandingCents <= 0) {
    throw new Error("Esta fatura não tem valor a pagar.");
  }

  // 2. Cria o débito na conta. O id numerado impede pagar duas vezes com clique duplo.
  const previousPayments = txs.filter((t) => isPaymentOfInvoice(t, invoice, card.name));
  let sequence = previousPayments.length;
  while (previousPayments.some((t) => t.id === invoicePaymentId(invoiceId, sequence))) sequence++;

  const inserted = await db
    .insert(transactions)
    .values({
      id: invoicePaymentId(invoiceId, sequence),
      userId: user.id,
      type: "expense",
      amountCents: outstandingCents,
      description: `Pagamento Fatura ${card.name} (${invoice.referenceMonth})`,
      date: getLocalTodayDateString(),
      status: "paid",
      isForecast: false,
      bankAccountId: paymentAccount.id,
      source: "manual",
    })
    .onConflictDoNothing()
    .returning({ id: transactions.id });

  if (inserted.length === 0) {
    throw new Error("O pagamento desta fatura já foi registrado.");
  }

  // 3. Marca a fatura como paga
  await syncInvoiceStatus(user.id, invoiceId);

  revalidatePath("/cartoes");
  revalidatePath("/contas");
  revalidatePath("/financas");
  revalidatePath("/");

  return { success: true };
}
