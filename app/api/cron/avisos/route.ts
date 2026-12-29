import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { pushSubscriptions } from "@/lib/db/schema";
import { generateForecasts } from "@/lib/forecasts";
import { sendPushToUser } from "@/lib/push";
import { getDueReminders } from "@/lib/reminders";
import { addDaysToIsoDate, getLocalTodayDateString } from "@/utils/dates";
import { buildReminderMessage } from "@/utils/reminders";

/** Chamada pela Vercel todo dia às 8h (vercel.json). Avisa o que vence hoje e amanhã. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const today = getLocalTodayDateString();
  const months = new Set([today.slice(0, 7), addDaysToIsoDate(today, 1).slice(0, 7)]);
  const users = await db.selectDistinct({ id: pushSubscriptions.userId }).from(pushSubscriptions);

  let sent = 0;
  let failed = 0;
  for (const { id } of users) {
    try {
      // As contas fixas do mês só existem depois que alguém abre o app. Sem isto, a do dia 1º não avisaria
      for (const month of months) await generateForecasts(id, month);

      const message = buildReminderMessage(await getDueReminders(id), today);
      if (message) sent += await sendPushToUser(id, message);
    } catch (err: unknown) {
      // O problema de uma pessoa não pode deixar a outra sem aviso
      failed++;
      console.error("Erro ao avisar um usuário:", err);
    }
  }

  return NextResponse.json({ sent, failed }, { status: failed > 0 ? 500 : 200 });
}
