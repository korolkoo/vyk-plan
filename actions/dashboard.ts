"use server";

import { db } from "@/lib/db";
import {
  bankAccounts,
  cardInvoices,
  creditCards,
  goals,
  goalContributions,
  transactions,
  weddingInstallments,
  weddingItems,
  weddingSettings,
} from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { and, desc, eq, inArray, isNotNull, ne } from "drizzle-orm";
import { getWeddingFundEntries } from "@/lib/transaction-links";
import { calculateInvoiceDates } from "@/utils/invoices";
import { getLocalTodayDateString } from "@/utils/dates";
import {
  getAccountBalanceCents,
  getCardDueCents,
  getCashFlowTotals,
  getWeddingShareCents,
  isSavingsAccount,
  sumCents,
} from "@/utils/finance";
import { formatYearMonth, getDaysRemaining } from "@/utils/format";
import type { Transaction, TransactionType } from "@/types/types";

export interface DashboardCardSummary {
  id: string;
  name: string;
  color: string;
  dueDay: number;
  openInvoiceCents: number;
}

export interface DashboardAvailability {
  totalBalanceCents: number;
  goalsReserveCents: number;
  weddingReserveCents: number;
  openInvoicesCents: number;
  pendingExpensesCents: number;
  availableFreeCents: number;
  freePercentage: number;
  goalsPercentage: number;
  weddingPercentage: number;
  obligationsPercentage: number;
  cardsInvoicesList: {
    id: string;
    name: string;
    color: string;
    openInvoiceCents: number;
  }[];
  goalsList: {
    id: string;
    name: string;
    icon: string;
    color: string;
    currentCents: number;
  }[];
}


export interface DashboardData {
  user: {
    id: string;
    name: string;
    email: string;
  };
  currentMonth: string; // YYYY-MM
  monthLabel: string;
  metrics: {
    totalBalanceCents: number;
    activeAccountsCount: number;
    incomePaidCents: number;
    expensePaidCents: number;
    expensePendingCents: number; // Consolidado: Contas/previsões + faturas abertas de cartões
    billsPendingCents: number;
    openInvoicesCents: number;
    monthBalanceCents: number;
  };
  availability: DashboardAvailability;
  wedding: {
    weddingDate: string | null;
    daysRemaining: number;
    reserveCents: number;
    committedCents: number;
    targetBudgetCents: number;
    progressPercentage: number;
  };
  cards: DashboardCardSummary[];
  accounts: { id: string; name: string; color: string }[];
  recentTransactions: Transaction[];
}

/**
 * Soma das poupanças da outra pessoa, usada só para dividir a reserva do casamento.
 * Fica no servidor: não devolver este valor para a tela, pois o ambiente individual é privado.
 */
async function getPartnerSavingsCents(userId: string): Promise<number> {
  const accounts = await db
    .select()
    .from(bankAccounts)
    .where(and(ne(bankAccounts.userId, userId), eq(bankAccounts.archived, false)));
  const txs = await db
    .select()
    .from(transactions)
    .where(and(ne(transactions.userId, userId), eq(transactions.status, "paid")));

  return accounts
    .filter(isSavingsAccount)
    .reduce((sum, acc) => sum + getAccountBalanceCents(acc, txs), 0);
}

/**
 * Agrega todos os dados da tela inicial do usuário logado em uma única query consolidada.
 */
export async function getDashboardDataAction(): Promise<DashboardData> {
  const user = await requireUser();

  const today = getLocalTodayDateString();
  const currentMonth = today.slice(0, 7);
  const monthLabel = formatYearMonth(currentMonth);

  // 1. Contas Bancárias e Saldo Real
  const userAccounts = await db
    .select()
    .from(bankAccounts)
    .where(and(eq(bankAccounts.userId, user.id), eq(bankAccounts.archived, false)));

  const allTransactions = await db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, user.id));

  const totalBalanceCents = userAccounts.reduce(
    (sum, acc) => sum + getAccountBalanceCents(acc, allTransactions),
    0
  );

  // 2. Entradas e saídas do mês corrente (compras no cartão contam só na fatura)
  const { incomePaidCents, expensePaidCents, expensePendingCents } = getCashFlowTotals(
    allTransactions.filter((t) => t.date.startsWith(currentMonth))
  );

  const monthBalanceCents = incomePaidCents - expensePaidCents;

  // 3. Cartões de Crédito: fatura atual e atrasadas
  const userCards = await db
    .select()
    .from(creditCards)
    .where(eq(creditCards.userId, user.id));

  const cardSummaries: DashboardCardSummary[] = [];
  let totalOpenInvoicesCents = 0;

  if (userCards.length > 0) {
    const cardIds = userCards.map((c) => c.id);

    const invoices = await db
      .select()
      .from(cardInvoices)
      .where(inArray(cardInvoices.creditCardId, cardIds));

    for (const card of userCards) {
      const { referenceMonth } = calculateInvoiceDates(today, card.closingDay, card.dueDay);
      const openInvoiceCents = getCardDueCents(
        card.id,
        card.name,
        referenceMonth,
        invoices,
        allTransactions
      );

      totalOpenInvoicesCents += openInvoiceCents;

      cardSummaries.push({
        id: card.id,
        name: card.name,
        color: card.color,
        dueDay: card.dueDay,
        openInvoiceCents,
      });
    }
  }

  // 4. Metas Pessoais & Gastos Futuros Reservados
  const userGoals = await db
    .select({
      id: goals.id,
      name: goals.name,
      icon: goals.icon,
      color: goals.color,
    })
    .from(goals)
    .where(eq(goals.userId, user.id));

  let goalsReserveCents = 0;
  const goalsList: {
    id: string;
    name: string;
    icon: string;
    color: string;
    currentCents: number;
  }[] = [];

  if (userGoals.length > 0) {
    const goalIds = userGoals.map((g) => g.id);
    const contribs = await db
      .select({
        goalId: goalContributions.goalId,
        amountCents: goalContributions.amountCents,
      })
      .from(goalContributions)
      .where(inArray(goalContributions.goalId, goalIds));

    for (const g of userGoals) {
      const currentCents = contribs
        .filter((c) => c.goalId === g.id)
        .reduce((sum, c) => sum + c.amountCents, 0);

      goalsReserveCents += currentCents;

      if (currentCents > 0) {
        goalsList.push({
          id: g.id,
          name: g.name,
          icon: g.icon,
          color: g.color,
          currentCents,
        });
      }
    }
  }

  // 5. Casamento Compartilhado (Cofrinho)

  const [wedding] = await db
    .select()
    .from(weddingSettings)
    .where(eq(weddingSettings.id, "wedding_global"))
    .limit(1);

  const fundEntries = await getWeddingFundEntries();
  const weddingPaidCents = sumCents(
    await db
      .select({ amountCents: weddingInstallments.amountCents })
      .from(weddingInstallments)
      .where(isNotNull(weddingInstallments.paidAt))
  );
  // As parcelas saem da reserva, então ela diminui conforme são pagas
  const weddingContributedCents = sumCents(fundEntries);
  const weddingReserveCents = Math.max(0, weddingContributedCents - weddingPaidCents);

  // Aportes que vieram de um lançamento já saíram do saldo; só os manuais estão nas poupanças.
  // Cada pessoa desconta a sua parte, na proporção do que tem guardado.
  const weddingInSavingsCents = Math.min(
    weddingReserveCents,
    sumCents(fundEntries.filter((e) => !e.linkedTransactionId))
  );
  const ownSavingsCents = userAccounts
    .filter(isSavingsAccount)
    .reduce((sum, acc) => sum + getAccountBalanceCents(acc, allTransactions), 0);
  const weddingInAccountsCents = getWeddingShareCents(
    weddingInSavingsCents,
    ownSavingsCents,
    await getPartnerSavingsCents(user.id)
  );

  const items = await db.select().from(weddingItems);
  const totalCommittedCents = items.reduce((sum, i) => sum + i.totalCents, 0);

  const daysRemaining = wedding?.weddingDate
    ? getDaysRemaining(wedding.weddingDate)
    : 0;

  const targetWeddingBaseCents = Math.max(
    totalCommittedCents,
    wedding?.totalBudgetCents || 0
  );

  const progressPercentage =
    targetWeddingBaseCents > 0
      ? Math.min(100, Math.round((Math.max(weddingContributedCents, weddingPaidCents) / targetWeddingBaseCents) * 100))
      : 0;

  // 6. Cálculo da Disponibilidade Real (Saldo Realmente Livre)
  // Saldo Total - Metas/Gastos Programados - Casamento - Faturas Abertas - Contas Pendentes do Mês
  const reservedObligationsCents = totalOpenInvoicesCents + expensePendingCents;
  const availableFreeCents = Math.max(
    0,
    totalBalanceCents - goalsReserveCents - weddingInAccountsCents - reservedObligationsCents
  );

  const totalBase = Math.max(1, totalBalanceCents);
  const freePercentage = Math.min(100, Math.round((availableFreeCents / totalBase) * 100));
  const goalsPercentage = Math.round((goalsReserveCents / totalBase) * 100);
  const weddingPercentage = Math.round((weddingInAccountsCents / totalBase) * 100);
  const obligationsPercentage = Math.round((reservedObligationsCents / totalBase) * 100);

  // 7. Últimas 5 Transações
  const recentRaw = await db
    .select()
    .from(transactions)
    .where(eq(transactions.userId, user.id))
    .orderBy(desc(transactions.createdAt))
    .limit(5);

  const recentTransactions: Transaction[] = recentRaw.map((t) => ({
    id: t.id,
    userId: t.userId,
    type: t.type as TransactionType,
    amountCents: t.amountCents,
    description: t.description,
    date: t.date,
    status: t.status as "pending" | "paid",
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
    source: (t.source as "manual" | "auto") || "manual",
    notes: t.notes,
  }));

  return {
    user: {
      id: user.id,
      name: user.name || "Usuário",
      email: user.email,
    },
    currentMonth,
    monthLabel,
    metrics: {
      totalBalanceCents,
      activeAccountsCount: userAccounts.length,
      incomePaidCents,
      expensePaidCents,
      expensePendingCents: reservedObligationsCents, // Contas/previsões + faturas abertas de cartões
      billsPendingCents: expensePendingCents,
      openInvoicesCents: totalOpenInvoicesCents,
      monthBalanceCents,
    },
    availability: {
      totalBalanceCents,
      goalsReserveCents,
      weddingReserveCents: weddingInAccountsCents,
      openInvoicesCents: totalOpenInvoicesCents,
      pendingExpensesCents: expensePendingCents,
      availableFreeCents,
      freePercentage,
      goalsPercentage,
      weddingPercentage,
      obligationsPercentage,
      cardsInvoicesList: cardSummaries.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
        openInvoiceCents: c.openInvoiceCents,
      })),
      goalsList,
    },

    wedding: {
      weddingDate: wedding?.weddingDate || null,
      daysRemaining,
      reserveCents: weddingReserveCents,
      committedCents: totalCommittedCents,
      targetBudgetCents: targetWeddingBaseCents,
      progressPercentage,
    },
    cards: cardSummaries,
    accounts: userAccounts.map((a) => ({
      id: a.id,
      name: a.name,
      color: a.color,
    })),
    recentTransactions,
  };
}
