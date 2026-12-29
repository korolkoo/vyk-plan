"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { deleteTransactionAction } from "@/actions/transacoes";
import { syncWeddingFundEntry } from "@/lib/transaction-links";
import { getDueReminders } from "@/lib/reminders";
import type { DueReminder } from "@/utils/reminders";
import { and, desc, eq, isNull } from "drizzle-orm";

export interface PendingAutoTransaction {
  id: string;
  type: "income" | "expense" | "transfer";
  amountCents: number;
  description: string;
  date: string;
  establishment?: string;
  channel?: "pix" | "credit_card" | "debit" | "invoice";
  suggestedCategoryId?: string | null;
  suggestedCategoryName?: string | null;
  createdAt: string;
}

/**
 * Busca todas as movimentações capturadas automaticamente (via notificação/SMS)
 * que ainda estão pendentes de categorização pelo usuário logado.
 */
export async function getPendingAutoTransactionsAction(): Promise<PendingAutoTransaction[]> {
  const user = await requireUser();

  const results = await db
    .select()
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, user.id),
        eq(transactions.source, "auto"),
        isNull(transactions.categoryId)
      )
    )
    .orderBy(desc(transactions.createdAt));

  return results.map((tx) => {
    let establishment: string | undefined;
    let channel: "pix" | "credit_card" | "debit" | "invoice" | undefined;
    let suggestedCategoryId: string | null = null;
    let suggestedCategoryName: string | null = null;

    if (tx.notes) {
      try {
        const parsedNotes = JSON.parse(tx.notes);
        establishment = parsedNotes.establishment;
        channel = parsedNotes.channel;
        suggestedCategoryId = parsedNotes.suggestedCategoryId || null;
        suggestedCategoryName = parsedNotes.suggestedCategoryName || null;
      } catch {
        // Ignora se não for JSON
      }
    }

    return {
      id: tx.id,
      type: tx.type as "income" | "expense" | "transfer",
      amountCents: tx.amountCents,
      description: tx.description,
      date: tx.date,
      establishment,
      channel,
      suggestedCategoryId,
      suggestedCategoryName,
      createdAt: tx.createdAt.toISOString(),
    };
  });
}

/**
 * Confirma a categoria de uma transação automática com 1 toque.
 * Marca o status como 'paid' (já efetuada).
 */
export async function confirmAutoTransactionCategoryAction(
  transactionId: string,
  categoryId: string
) {
  const user = await requireUser();

  const [tx] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, transactionId), eq(transactions.userId, user.id)))
    .limit(1);

  if (!tx) {
    throw new Error("Transação não encontrada.");
  }

  // Atualiza com a categoria escolhida e marca como liquidada
  await db
    .update(transactions)
    .set({
      categoryId,
      status: "paid",
    })
    .where(and(eq(transactions.id, transactionId), eq(transactions.userId, user.id)));

  await syncWeddingFundEntry({ ...tx, categoryId });

  revalidatePath("/");
  revalidatePath("/financas");
  revalidatePath("/calendario");

  return { success: true };
}

/**
 * Descarta ou exclui uma movimentação automática não desejada.
 */
export async function dismissAutoTransactionAction(transactionId: string) {
  return deleteTransactionAction(transactionId);
}

/** O que vence hoje e amanhã: contas, faturas de cartão e parcelas do casamento. */
export async function getDueRemindersAction(): Promise<DueReminder[]> {
  const user = await requireUser();
  return getDueReminders(user.id);
}
