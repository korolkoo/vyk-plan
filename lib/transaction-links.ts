import { and, eq, isNotNull, like } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  categories,
  goalContributions,
  goals,
  transactions,
  weddingFundEntries,
} from "@/lib/db/schema";

type TransactionRow = typeof transactions.$inferSelect;

const goalNoteTag = (transactionId: string) => `[Despesa vinculada: ${transactionId}]`;

/** Mantém o aporte do casamento igual ao lançamento (cria, atualiza ou remove). */
export async function syncWeddingFundEntry(
  tx: Pick<TransactionRow, "id" | "amountCents" | "date" | "description" | "categoryId">
) {
  const [category] = tx.categoryId
    ? await db.select().from(categories).where(eq(categories.id, tx.categoryId)).limit(1)
    : [];

  if (category?.systemKey !== "wedding") {
    await db.delete(weddingFundEntries).where(eq(weddingFundEntries.linkedTransactionId, tx.id));
    return;
  }

  const values = { amountCents: tx.amountCents, date: tx.date, note: tx.description };
  const updated = await db
    .update(weddingFundEntries)
    .set(values)
    .where(eq(weddingFundEntries.linkedTransactionId, tx.id))
    .returning({ id: weddingFundEntries.id });

  if (updated.length === 0) {
    await db
      .insert(weddingFundEntries)
      .values({ id: `wfe_${tx.id}`, ...values, linkedTransactionId: tx.id })
      .onConflictDoNothing();
  }
}

/**
 * Aportes válidos da reserva do casamento. Ignora os vinculados a lançamentos
 * que ainda estão pendentes ou que já foram excluídos.
 */
export async function getWeddingFundEntries() {
  const [entries, paidLinks] = await Promise.all([
    db.select().from(weddingFundEntries),
    db
      .select({ id: weddingFundEntries.id })
      .from(weddingFundEntries)
      .innerJoin(transactions, eq(weddingFundEntries.linkedTransactionId, transactions.id))
      .where(and(isNotNull(weddingFundEntries.linkedTransactionId), eq(transactions.status, "paid"))),
  ]);
  const paidIds = new Set(paidLinks.map((l) => l.id));

  return entries
    .filter((e) => !e.linkedTransactionId || paidIds.has(e.id))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Garante que a meta é do usuário antes de descontar dela. */
export async function assertGoalOwner(goalId: string, userId: string) {
  const [goal] = await db
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
    .limit(1);
  if (!goal) throw new Error("Meta não encontrada.");
}

/** Desconta da meta o valor de uma despesa paga com ela. */
export async function createGoalWithdrawal(
  goalId: string,
  tx: Pick<TransactionRow, "id" | "amountCents" | "date" | "description">
) {
  await db.insert(goalContributions).values({
    id: `gcontrib_w_${tx.id}`,
    goalId,
    amountCents: -Math.abs(tx.amountCents),
    date: tx.date,
    note: `${goalNoteTag(tx.id)} ${tx.description}`,
  });
}

export async function updateGoalWithdrawal(
  tx: Pick<TransactionRow, "id" | "amountCents" | "date" | "description">
) {
  await db
    .update(goalContributions)
    .set({
      amountCents: -Math.abs(tx.amountCents),
      date: tx.date,
      note: `${goalNoteTag(tx.id)} ${tx.description}`,
    })
    .where(like(goalContributions.note, `%${goalNoteTag(tx.id)}%`));
}

/** Remove tudo o que um lançamento criou em outras áreas. */
export async function deleteTransactionLinks(transactionId: string) {
  await db
    .delete(weddingFundEntries)
    .where(eq(weddingFundEntries.linkedTransactionId, transactionId));
  await db
    .delete(goalContributions)
    .where(like(goalContributions.note, `%${goalNoteTag(transactionId)}%`));
}
