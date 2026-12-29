// vyk-plan/utils/push-client.ts
// Liga e desliga os avisos neste aparelho. Só roda no navegador.

import { getPushKeyAction, removePushDeviceAction, savePushDeviceAction } from "@/actions/avisos";

/** Endereço do aparelho guardado no servidor. Se existe, a pessoa quer receber avisos aqui. */
const STORAGE_KEY = "vyk-avisos";

export type PushState =
  | "on"
  | "off"
  /** iPhone: só funciona com o app na tela de início */
  | "needs-install"
  | "blocked"
  | "unsupported";

function isIos(): boolean {
  return /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function getPushState(): PushState {
  const isSupported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!isSupported) {
    const isInstalled = window.matchMedia("(display-mode: standalone)").matches;
    return isIos() && !isInstalled ? "needs-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && localStorage.getItem(STORAGE_KEY) ? "on" : "off";
}

function usesKey(subscription: PushSubscription, publicKey: string): boolean {
  const current = subscription.options.applicationServerKey;
  if (!current) return true;
  const base64 = btoa(String.fromCharCode(...new Uint8Array(current)));
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") === publicKey;
}

async function subscribeDevice(publicKey: string, welcome: boolean): Promise<void> {
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;

  let subscription = await pushManager.getSubscription();
  if (subscription && !usesKey(subscription, publicKey)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });

  const { endpoint, keys } = subscription.toJSON();
  const res = await savePushDeviceAction(
    { endpoint: endpoint ?? "", p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" },
    { welcome }
  );
  if (!res.success) {
    await subscription.unsubscribe();
    throw new Error("O servidor não guardou o aparelho");
  }
  localStorage.setItem(STORAGE_KEY, subscription.endpoint);
}

/** O pedido de permissão precisa vir direto do toque, então a chave já deve estar carregada. */
export async function enablePush(publicKey: string): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return getPushState();
  await subscribeDevice(publicKey, true);
  return "on";
}

export async function disablePush(): Promise<void> {
  const endpoint = localStorage.getItem(STORAGE_KEY);
  if (!endpoint) return;
  localStorage.removeItem(STORAGE_KEY);
  await removePushDeviceAction(endpoint);
  const registration = await navigator.serviceWorker.getRegistration();
  await (await registration?.pushManager.getSubscription())?.unsubscribe();
}

/** O navegador às vezes troca o endereço do aparelho. Sem isto, os avisos parariam sem ninguém notar. */
export async function syncPush(): Promise<void> {
  if (getPushState() !== "on") return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription?.endpoint === localStorage.getItem(STORAGE_KEY)) return;
    const publicKey = await getPushKeyAction();
    if (publicKey) await subscribeDevice(publicKey, false);
  } catch (err: unknown) {
    console.error("Erro ao renovar os avisos:", err);
  }
}
