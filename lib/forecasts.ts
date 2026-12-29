import { and, eq, like } from "drizzle-orm";
import { db } from "@/lib/db";
import { recurrences, transactions } from "@/lib/db/schema";
import { addDaysToIsoDate, getLocalCurrentMonthString } from "@/utils/dates";
import { getForecastForMonth } from "@/utils/recurrences";

/**
 * Gera transações previstas (isForecast = true, status = 'pending') para o mês
 * especificado (YYYY-MM) com base nas recorrências ativas que ainda não tenham
 * um lançamento gerado naquele mês. Retorna quantas criou ou atualizou.
 */
export async function generateForecasts(userId: string, month: string): Promise<number> {
  const userRecurrences = await db
    .select()
    .from(recurrences)
    .where(and(eq(recurrences.userId, userId), eq(recurrences.active, true)));

  // Navegar por meses antigos não deve criar contas atrasadas que nunca existiram no app
  const previousMonth = addDaysToIsoDate(`${getLocalCurrentMonthString()}-01`, -1).slice(0, 7);
  if (month < previousMonth) return 0;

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
          eq(transactions.userId, userId),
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
        userId,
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

  return generatedCount;
}
