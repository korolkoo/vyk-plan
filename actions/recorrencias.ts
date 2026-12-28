"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { recurrences, transactions } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";
import { and, asc, eq, like } from "drizzle-orm";
import type { Recurrence, RecurrenceFrequency, TransactionType } from "@/types/types";
import { addDaysToIsoDate, getLocalCurrentMonthString } from "@/utils/dates";
import { getForecastForMonth, joinExemptMonths, parseExemptMonths } from "@/utils/recurrences";

/**
 * Busca todas as regras de recorrência do usuário logado.
 */
export async function getRecurrencesAction(): Promise<Recurrence[]> {
  const user = await requireUser();

  const results = await db
    .select()
    .from(recurrences)
    .where(eq(recurrences.userId, user.id))
    .orderBy(asc(recurrences.dayOfMonth));

  return results.map((r) => ({
    id: r.id,
    userId: r.userId,
    type: r.type as Exclude<TransactionType, "transfer">,
    description: r.description,
    amountCents: r.amountCents,
    categoryId: r.categoryId,
    bankAccountId: r.bankAccountId,
    creditCardId: r.creditCardId,
    frequency: r.frequency as RecurrenceFrequency,
    dayOfMonth: r.dayOfMonth,
    startDate: r.startDate,
    endDate: r.endDate,
    active: r.active,
    calculationMode: (r.calculationMode as "fixed" | "per_day") || "fixed",
    dailyRateCents: r.dailyRateCents,
    applicableDays: r.applicableDays,
    exemptMonths: r.exemptMonths,
    billingShift: r.billingShift,
  }));
}

/**
 * Cria uma nova regra de recorrência financeira.
 */
export async function createRecurrenceAction(data: {
  type: Exclude<TransactionType, "transfer">;
  description: string;
  amountCents: number;
  categoryId?: string | null;
  bankAccountId?: string | null;
  frequency: RecurrenceFrequency;
  dayOfMonth: number;
  startDate: string; // YYYY-MM-DD
  endDate?: string | null;
  calculationMode?: "fixed" | "per_day";
  dailyRateCents?: number | null;
  applicableDays?: string | null;
  exemptMonths?: string | null;
  billingShift?: number;
}) {
  const user = await requireUser();

  if (!data.description || !data.description.trim()) {
    throw new Error("A descrição da recorrência é obrigatória.");
  }

  const calculationMode = data.calculationMode || "fixed";
  const dailyRateCents = data.dailyRateCents ?? null;
  const amountCents =
    calculationMode === "per_day" && dailyRateCents
      ? dailyRateCents
      : Math.round(data.amountCents);

  if (amountCents <= 0) {
    throw new Error("O valor deve ser maior que zero.");
  }

  const id = "rec_" + Math.random().toString(36).substring(2, 10);

  await db.insert(recurrences).values({
    id,
    userId: user.id,
    type: data.type,
    description: data.description.trim(),
    amountCents,
    categoryId: data.categoryId || null,
    bankAccountId: data.bankAccountId || null,
    frequency: data.frequency,
    dayOfMonth: data.dayOfMonth,
    startDate: data.startDate,
    endDate: data.endDate || null,
    active: true,
    calculationMode,
    dailyRateCents,
    applicableDays: data.applicableDays || null,
    exemptMonths: data.exemptMonths || null,
    billingShift: data.billingShift ?? 0,
  });

  revalidatePath("/financas/recorrencias");
  revalidatePath("/financas");
  revalidatePath("/calendario");
  revalidatePath("/");

  return { success: true, id };
}

/**
 * Atualiza os dados de uma regra de recorrência existente.
 */
export async function updateRecurrenceAction(
  id: string,
  data: {
    description?: string;
    amountCents?: number;
    categoryId?: string | null;
    bankAccountId?: string | null;
    frequency?: RecurrenceFrequency;
    dayOfMonth?: number;
    startDate?: string;
    endDate?: string | null;
    active?: boolean;
    calculationMode?: "fixed" | "per_day";
    dailyRateCents?: number | null;
    applicableDays?: string | null;
    exemptMonths?: string | null;
    billingShift?: number;
  }
) {
  const user = await requireUser();

  const updates: Record<string, unknown> = {};
  if (data.description !== undefined) updates.description = data.description.trim();
  if (data.amountCents !== undefined) updates.amountCents = Math.round(data.amountCents);
  if (data.categoryId !== undefined) updates.categoryId = data.categoryId;
  if (data.bankAccountId !== undefined) updates.bankAccountId = data.bankAccountId;
  if (data.frequency !== undefined) updates.frequency = data.frequency;
  if (data.dayOfMonth !== undefined) updates.dayOfMonth = data.dayOfMonth;
  if (data.startDate !== undefined) updates.startDate = data.startDate;
  if (data.endDate !== undefined) updates.endDate = data.endDate;
  if (data.active !== undefined) updates.active = data.active;
  if (data.calculationMode !== undefined) updates.calculationMode = data.calculationMode;
  if (data.dailyRateCents !== undefined) updates.dailyRateCents = data.dailyRateCents;
  if (data.applicableDays !== undefined) updates.applicableDays = data.applicableDays;
  if (data.exemptMonths !== undefined) {
    // Preserva os meses em que a previsão foi excluída manualmente
    const [current] = await db
      .select({ exemptMonths: recurrences.exemptMonths })
      .from(recurrences)
      .where(and(eq(recurrences.id, id), eq(recurrences.userId, user.id)))
      .limit(1);
    updates.exemptMonths = joinExemptMonths(
      parseExemptMonths(data.exemptMonths).months,
      parseExemptMonths(current?.exemptMonths).skipped
    );
  }
  if (data.billingShift !== undefined) updates.billingShift = data.billingShift;

  await db
    .update(recurrences)
    .set(updates)
    .where(and(eq(recurrences.id, id), eq(recurrences.userId, user.id)));

  revalidatePath("/financas/recorrencias");
  revalidatePath("/financas");
  revalidatePath("/calendario");
  revalidatePath("/");

  return { success: true };
}


/**
 * Ativa ou desativa uma regra de recorrência.
 */
export async function toggleRecurrenceActiveAction(id: string, active: boolean) {
  const user = await requireUser();

  await db
    .update(recurrences)
    .set({ active })
    .where(and(eq(recurrences.id, id), eq(recurrences.userId, user.id)));

  revalidatePath("/financas");
  return { success: true };
}

/**
 * Exclui uma regra de recorrência e remove transações previstas pendentes vinculadas.
 */
export async function deleteRecurrenceAction(id: string) {
  const user = await requireUser();

  // 1. Remove transações previstas geradas por essa recorrência que ainda estejam pendentes
  await db
    .delete(transactions)
    .where(
      and(
        eq(transactions.userId, user.id),
        eq(transactions.recurrenceId, id),
        eq(transactions.isForecast, true),
        eq(transactions.status, "pending")
      )
    );

  // 2. Remove a regra de recorrência
  await db
    .delete(recurrences)
    .where(and(eq(recurrences.id, id), eq(recurrences.userId, user.id)));

  revalidatePath("/financas/recorrencias");
  revalidatePath("/financas");
  revalidatePath("/calendario");
  revalidatePath("/");

  return { success: true };
}


/**
 * Gera transações previstas (isForecast = true, status = 'pending') para o mês
 * especificado (YYYY-MM) com base nas recorrências ativas que ainda não tenham
 * um lançamento gerado naquele mês.
 */
export async function generateForecastsAction(month: string) {
  const user = await requireUser();

  const userRecurrences = await db
    .select()
    .from(recurrences)
    .where(and(eq(recurrences.userId, user.id), eq(recurrences.active, true)));

  // Navegar por meses antigos não deve criar contas atrasadas que nunca existiram no app
  const previousMonth = addDaysToIsoDate(`${getLocalCurrentMonthString()}-01`, -1).slice(0, 7);
  if (month < previousMonth) return { success: true, count: 0 };

  let generatedCount = 0;

  for (const rec of userRecurrences) {
    const forecast = getForecastForMonth(rec, month);
    if (!forecast) continue;

    // Verifica se já existe um lançamento desta recorrência no mês
    const [existing] = await db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, user.id),
          eq(transactions.recurrenceId, rec.id),
          like(transactions.date, `${month}%`)
        )
      )
      .limit(1);

    if (existing) {
      // Só atualiza previsões que não foram ajustadas à mão nem pagas
      if (
        existing.isForecast &&
        existing.status === "pending" &&
        (existing.amountCents !== forecast.amountCents ||
          existing.description !== forecast.description)
      ) {
        await db
          .update(transactions)
          .set({ amountCents: forecast.amountCents, description: forecast.description })
          .where(eq(transactions.id, existing.id));
        generatedCount++;
      }
      continue;
    }

    // O id previsível impede previsões duplicadas quando duas telas carregam juntas
    const inserted = await db
      .insert(transactions)
      .values({
        id: `tx_fc_${rec.id}_${month}`,
        userId: user.id,
        type: rec.type,
        amountCents: forecast.amountCents,
        description: forecast.description,
        date: forecast.date,
        status: "pending",
        isForecast: true,
        categoryId: rec.categoryId,
        bankAccountId: rec.bankAccountId,
        recurrenceId: rec.id,
        source: "manual",
      })
      .onConflictDoNothing()
      .returning({ id: transactions.id });

    generatedCount += inserted.length;
  }

  if (generatedCount > 0) {
    revalidatePath("/financas");
    revalidatePath("/calendario");
    revalidatePath("/");
  }

  return { success: true, count: generatedCount };
}
