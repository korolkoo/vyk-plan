"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { bankAccounts, recurrences, transactions } from "@/lib/db/schema";
import { findRelatedInvoiceId, syncInvoiceStatus } from "@/lib/invoices";
import {
  assertGoalOwner,
  createGoalWithdrawal,
  deleteTransactionLinks,
  syncWeddingFundEntry,
  updateGoalWithdrawal,
} from "@/lib/transaction-links";
import { requireUser } from "@/lib/session";
import { SQL, and, desc, eq, isNull, like } from "drizzle-orm";
import { getLocalTodayDateString } from "@/utils/dates";
import { isCardPurchase, isInvoicePayment } from "@/utils/finance";
import { joinExemptMonths, parseExemptMonths } from "@/utils/recurrences";
import { buildEntrySuggestions, type EntrySuggestions } from "@/utils/suggestions";
import type {
  Transaction,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "@/types/types";

/**
 * Busca todas as transações do usuário logado, com filtros opcionais
 * por mês de competência (YYYY-MM), categoria ou status.
 */
export async function getTransactionsAction(filters?: {
  month?: string; // Formato YYYY-MM
  categoryId?: string;
  status?: TransactionStatus;
}): Promise<Transaction[]> {
  const user = await requireUser();

  const conditions: SQL[] = [eq(transactions.userId, user.id)];

  if (filters?.month) {
    // Filtra pelo prefixo do mês no formato YYYY-MM
    conditions.push(like(transactions.date, `${filters.month}%`));
  }

  if (filters?.categoryId) {
    conditions.push(eq(transactions.categoryId, filters.categoryId));
  }

  if (filters?.status) {
    conditions.push(eq(transactions.status, filters.status));
  }

  const results = await db
    .select()
    .from(transactions)
    .where(and(...conditions))
    .orderBy(desc(transactions.date), desc(transactions.createdAt));

  return results.map((t) => ({
    id: t.id,
    userId: t.userId,
    type: t.type as TransactionType,
    amountCents: t.amountCents,
    description: t.description,
    date: t.date,
    status: t.status as TransactionStatus,
    isForecast: t.isForecast,
    categoryId: t.categoryId,
    bankAccountId: t.bankAccountId,
    creditCardId: t.creditCardId,
    invoiceId: t.invoiceId,
    transferToAccountId: t.transferToAccountId,
    installmentGroupId: t.installmentGroupId,
    installmentNumber: t.installmentNumber,
    installmentTotal: t.installmentTotal,
    recurrenceId: t.recurrenceId,
    source: t.source as TransactionSource,
    notes: t.notes,
  }));
}

async function assertAccountsOwner(ids: (string | null | undefined)[], userId: string) {
  for (const id of ids) {
    if (!id) continue;
    const [account] = await db
      .select({ id: bankAccounts.id })
      .from(bankAccounts)
      .where(and(eq(bankAccounts.id, id), eq(bankAccounts.userId, userId)))
      .limit(1);
    if (!account) throw new Error("Conta bancária não encontrada.");
  }
}

/**
 * Cria uma nova transação financeira no banco Neon.
 * Regra do produto: se a categoria tiver a systemKey "wedding",
 * cria automaticamente um aporte correspondente no fundo do Casamento.
 */
export async function createTransactionAction(data: {
  type: TransactionType;
  amountCents: number;
  description: string;
  date: string; // YYYY-MM-DD
  status?: TransactionStatus;
  isForecast?: boolean;
  categoryId?: string | null;
  bankAccountId?: string | null;
  creditCardId?: string | null;
  transferToAccountId?: string | null;
  linkedGoalId?: string | null;
  notes?: string | null;
}) {
  const user = await requireUser();

  if (!data.description || !data.description.trim()) {
    throw new Error("A descrição do lançamento é obrigatória.");
  }

  if (!data.amountCents || data.amountCents <= 0) {
    throw new Error("O valor deve ser maior que zero.");
  }

  if (!data.date) {
    throw new Error("A data do lançamento é obrigatória.");
  }

  if (data.type === "transfer") {
    if (!data.bankAccountId || !data.transferToAccountId) {
      throw new Error("Escolha a conta de origem e a de destino.");
    }
    if (data.bankAccountId === data.transferToAccountId) {
      throw new Error("A conta de destino deve ser diferente da conta de origem.");
    }
  }

  await assertAccountsOwner([data.bankAccountId, data.transferToAccountId], user.id);
  if (data.linkedGoalId) await assertGoalOwner(data.linkedGoalId, user.id);

  const id = "tx_" + Math.random().toString(36).substring(2, 10);
  const today = getLocalTodayDateString();
  const defaultStatus: TransactionStatus = data.date > today ? "pending" : "paid";
  const status: TransactionStatus = data.status || defaultStatus;

  // 1. Insere o lançamento
  await db.insert(transactions).values({
    id,
    userId: user.id,
    type: data.type,
    amountCents: Math.round(data.amountCents),
    description: data.description.trim(),
    date: data.date,
    status,
    isForecast: data.isForecast ?? false,
    categoryId: data.categoryId || null,
    bankAccountId: data.bankAccountId || null,
    creditCardId: data.creditCardId || null,
    transferToAccountId: data.transferToAccountId || null,
    source: "manual",
    notes: data.notes?.trim() || null,
  });

  // 2. Reflete no casamento e na meta, se for o caso
  const created = {
    id,
    amountCents: Math.round(data.amountCents),
    date: data.date,
    description: data.description.trim(),
  };
  if (data.categoryId) {
    await syncWeddingFundEntry({ ...created, categoryId: data.categoryId });
  }
  if (data.linkedGoalId && data.type === "expense") {
    await createGoalWithdrawal(data.linkedGoalId, created);
  }

  // 3. Revalida todas as rotas impactadas
  revalidatePath("/financas");
  revalidatePath("/contas");
  revalidatePath("/casamento");
  revalidatePath("/calendario");
  revalidatePath("/metas");
  revalidatePath("/");

  return { success: true, id };
}

/**
 * Alterna o status de um lançamento entre 'paid' e 'pending'.
 * Se for uma previsão confirmada, também desativa isForecast.
 * Um lançamento sem conta não mudaria nenhum saldo, então pede a conta antes de confirmar.
 */
export async function toggleTransactionStatusAction(
  id: string,
  bankAccountId?: string
): Promise<{ newStatus: TransactionStatus; needsAccount?: boolean }> {
  const user = await requireUser();

  const [tx] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
    .limit(1);

  if (!tx) {
    throw new Error("Lançamento não encontrado.");
  }

  const newStatus: TransactionStatus = tx.status === "paid" ? "pending" : "paid";
  const missingAccount = newStatus === "paid" && !tx.bankAccountId && !isCardPurchase(tx);
  if (missingAccount && !bankAccountId) return { newStatus: "pending", needsAccount: true };
  if (missingAccount) await assertAccountsOwner([bankAccountId], user.id);

  const newForecast = newStatus === "paid" ? false : tx.isForecast;
  const relatedInvoiceId = await findRelatedInvoiceId(tx);

  await db
    .update(transactions)
    .set({
      status: newStatus,
      isForecast: newForecast,
      ...(missingAccount && { bankAccountId }),
    })
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)));

  // Guarda a conta na regra para não perguntar de novo todo mês
  if (missingAccount && tx.recurrenceId) {
    await db
      .update(recurrences)
      .set({ bankAccountId })
      .where(
        and(
          eq(recurrences.id, tx.recurrenceId),
          eq(recurrences.userId, user.id),
          isNull(recurrences.bankAccountId)
        )
      );
  }

  if (relatedInvoiceId) await syncInvoiceStatus(user.id, relatedInvoiceId);

  revalidatePath("/financas");
  revalidatePath("/contas");
  revalidatePath("/calendario");
  revalidatePath("/");

  return { newStatus };
}

/**
 * Atualiza os dados de um lançamento existente.
 * Se tiver vínculo com o fundo de casamento, reflete os dados também.
 */
export async function updateTransactionAction(
  id: string,
  data: {
    description?: string;
    amountCents?: number;
    date?: string;
    status?: TransactionStatus;
    categoryId?: string | null;
    bankAccountId?: string | null;
    notes?: string | null;
  }
) {
  const user = await requireUser();

  const [tx] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
    .limit(1);

  if (!tx) {
    throw new Error("Lançamento não encontrado.");
  }

  const updates: Record<string, unknown> = {};
  if (data.description !== undefined) updates.description = data.description.trim();
  if (data.amountCents !== undefined) updates.amountCents = Math.round(data.amountCents);
  if (data.date !== undefined) updates.date = data.date;
  if (data.status !== undefined) updates.status = data.status;
  if (data.categoryId !== undefined) updates.categoryId = data.categoryId;
  if (data.bankAccountId !== undefined) updates.bankAccountId = data.bankAccountId;
  if (data.notes !== undefined) updates.notes = data.notes?.trim() || null;

  // Previsão ajustada à mão deixa de ser recalculada pela recorrência
  const wasAdjusted =
    (data.amountCents !== undefined && Math.round(data.amountCents) !== tx.amountCents) ||
    (data.description !== undefined && data.description.trim() !== tx.description);
  if (tx.isForecast && wasAdjusted) updates.isForecast = false;

  await assertAccountsOwner([data.bankAccountId], user.id);
  const relatedInvoiceId = await findRelatedInvoiceId(tx);

  const [updated] = await db
    .update(transactions)
    .set(updates)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
    .returning();

  // Reflete a mudança no casamento, na meta e na fatura
  await syncWeddingFundEntry(updated);
  await updateGoalWithdrawal(updated);
  if (relatedInvoiceId) await syncInvoiceStatus(user.id, relatedInvoiceId);

  revalidatePath("/financas");
  revalidatePath("/contas");
  revalidatePath("/casamento");
  revalidatePath("/calendario");
  revalidatePath("/");

  return { success: true };
}

/**
 * Exclui um lançamento financeiro.
 * Se houver aporte no fundo do casamento vinculado a este lançamento, remove-o também.
 */
export async function deleteTransactionAction(id: string) {
  const user = await requireUser();

  const [tx] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
    .limit(1);

  if (!tx) {
    throw new Error("Lançamento não encontrado.");
  }

  const relatedInvoiceId = await findRelatedInvoiceId(tx);
  await deleteTransactionLinks(id);

  // Conta fixa: marca o mês na recorrência para a previsão não ser criada de novo
  if (tx.recurrenceId) {
    const forecastMonth = tx.id.match(/_(\d{4}-\d{2})$/)?.[1] ?? tx.date.slice(0, 7);
    const [rule] = await db
      .select()
      .from(recurrences)
      .where(and(eq(recurrences.id, tx.recurrenceId), eq(recurrences.userId, user.id)))
      .limit(1);
    if (rule) {
      const { months, skipped } = parseExemptMonths(rule.exemptMonths);
      await db
        .update(recurrences)
        .set({ exemptMonths: joinExemptMonths(months, [...skipped, forecastMonth]) })
        .where(eq(recurrences.id, rule.id));
    }
  }

  // Remove o lançamento
  await db
    .delete(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)));

  if (relatedInvoiceId) await syncInvoiceStatus(user.id, relatedInvoiceId);

  revalidatePath("/financas");
  revalidatePath("/contas");
  revalidatePath("/casamento");
  revalidatePath("/calendario");
  revalidatePath("/metas");
  revalidatePath("/");

  return { success: true };
}

/** Atalhos do lançamento rápido: o que a pessoa mais lança, só com os dados dela. */
export async function getEntrySuggestionsAction(): Promise<EntrySuggestions> {
  const user = await requireUser();
  const recent = await db
    .select({
      id: transactions.id,
      type: transactions.type,
      description: transactions.description,
      categoryId: transactions.categoryId,
      bankAccountId: transactions.bankAccountId,
      creditCardId: transactions.creditCardId,
      installmentTotal: transactions.installmentTotal,
    })
    .from(transactions)
    .where(and(eq(transactions.userId, user.id), isNull(transactions.recurrenceId)))
    .orderBy(desc(transactions.createdAt))
    .limit(200);

  return buildEntrySuggestions(recent.filter((entry) => !isInvoicePayment(entry)));
}
