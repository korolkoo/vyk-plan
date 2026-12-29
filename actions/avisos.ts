"use server";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pushSubscriptions } from "@/lib/db/schema";
import { getPushPublicKey, sendPushToUser } from "@/lib/push";
import { requireUser } from "@/lib/session";

export interface DeviceSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Chave pública para o navegador pedir os avisos. null = ainda não configurado no servidor. */
export async function getPushKeyAction(): Promise<string | null> {
  await requireUser();
  return getPushPublicKey();
}

/** Guarda o aparelho. Se ele era de outra pessoa, passa a ser de quem está conectado. */
export async function savePushDeviceAction(
  { endpoint, p256dh, auth }: DeviceSubscription,
  options: { welcome: boolean }
): Promise<{ success: boolean }> {
  const user = await requireUser();
  if (!URL.canParse(endpoint) || new URL(endpoint).protocol !== "https:" || !p256dh || !auth) {
    return { success: false };
  }

  try {
    await db
      .insert(pushSubscriptions)
      .values({ endpoint, userId: user.id, p256dh, auth })
      .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId: user.id, p256dh, auth } });

    if (options.welcome) {
      // Serve também de teste: se este não sair, os próximos também não sairiam
      const sent = await sendPushToUser(
        user.id,
        {
          title: "Avisos ligados",
          body: "O vyk avisa quando uma conta vence hoje ou amanhã.",
          url: "/configuracoes",
          tag: "avisos-ligados",
        },
        endpoint
      );
      if (sent === 0) {
        await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
        return { success: false };
      }
    }
    return { success: true };
  } catch (err: unknown) {
    console.error("Erro ao guardar o aparelho:", err);
    return { success: false };
  }
}

export async function removePushDeviceAction(endpoint: string): Promise<{ success: boolean }> {
  const user = await requireUser();
  try {
    await db
      .delete(pushSubscriptions)
      .where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, user.id)));
    return { success: true };
  } catch (err: unknown) {
    console.error("Erro ao remover o aparelho:", err);
    return { success: false };
  }
}
