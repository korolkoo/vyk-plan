import { sendNotification, WebPushError } from "web-push";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pushSubscriptions } from "@/lib/db/schema";
import type { PushMessage } from "@/utils/reminders";

/** Horas que o aviso espera se o celular estiver desligado ou sem internet. */
const TIME_TO_LIVE_HOURS = 12;

/** O aparelho cancelou os avisos: o endereço não volta a funcionar. */
const GONE_STATUSES = [404, 410];

function getVapidDetails() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  // Endereço do app, exigido pela Apple e pelo Google. A Vercel preenche a variável sozinha.
  const subject = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "vyk.invalid"}`;
  return { subject, publicKey, privateKey };
}

/** Chave que o navegador usa para aceitar avisos só deste app. null = avisos não configurados. */
export function getPushPublicKey(): string | null {
  return getVapidDetails()?.publicKey ?? null;
}

/** Envia aos aparelhos da pessoa (ou só a um) e esquece os que cancelaram. Retorna quantos envios deram certo. */
export async function sendPushToUser(userId: string, message: PushMessage, onlyEndpoint?: string): Promise<number> {
  const vapidDetails = getVapidDetails();
  if (!vapidDetails) return 0;

  const devices = await db
    .select()
    .from(pushSubscriptions)
    .where(
      and(
        eq(pushSubscriptions.userId, userId),
        onlyEndpoint ? eq(pushSubscriptions.endpoint, onlyEndpoint) : undefined
      )
    );
  const results = await Promise.all(
    devices.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
          vapidDetails,
          TTL: TIME_TO_LIVE_HOURS * 60 * 60,
          timeout: 10_000,
        });
        return true;
      } catch (err: unknown) {
        const status = err instanceof WebPushError ? err.statusCode : null;
        if (status && GONE_STATUSES.includes(status)) {
          await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
        } else {
          console.error("Aviso não enviado:", status ?? err);
        }
        return false;
      }
    })
  );
  return results.filter(Boolean).length;
}
