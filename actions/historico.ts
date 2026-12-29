"use server";

import { and, asc, desc, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { bankAccounts, categories, creditCards, transactions } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { getAccountBalanceCents } from "@/utils/finance";
import type {
  BankAccountType,
  Category,
  HistoryData,
  TransactionSource,
  TransactionStatus,
  TransactionType,
} from "@/types/types";

/** Todas as movimentações do usuário logado. Só leitura. */
export async function getHistoryAction(): Promise<HistoryData> {
  const user = await requireUser();

  const [rows, accountRows, cardRows, categoryRows] = await Promise.all([
    db
      .select()
      .from(transactions)
      // Valor zero é aviso do celular que o app não reconheceu, não é movimentação
      .where(and(eq(transactions.userId, user.id), gt(transactions.amountCents, 0)))
      .orderBy(desc(transactions.date), desc(transactions.createdAt)),
    db.select().from(bankAccounts).where(eq(bankAccounts.userId, user.id)).orderBy(asc(bankAccounts.name)),
    db
      .select({ id: creditCards.id, name: creditCards.name, color: creditCards.color })
      .from(creditCards)
      .where(eq(creditCards.userId, user.id))
      .orderBy(asc(creditCards.name)),
    db
      .select()
      .from(categories)
      .where(or(isNull(categories.userId), eq(categories.userId, user.id)))
      .orderBy(asc(categories.name)),
  ]);

  return {
    entries: rows.map((row) => ({
      ...row,
      type: row.type as TransactionType,
      status: row.status as TransactionStatus,
      source: row.source as TransactionSource,
      createdAt: row.createdAt.toISOString(),
    })),
    accounts: accountRows.map((account) => ({
      id: account.id,
      userId: account.userId,
      name: account.name,
      type: account.type as BankAccountType,
      initialBalanceCents: account.initialBalanceCents,
      color: account.color,
      archived: account.archived,
      currentBalanceCents: getAccountBalanceCents(account, rows),
    })),
    cards: cardRows,
    categories: categoryRows as Category[],
  };
}
