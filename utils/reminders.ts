// vyk-plan/utils/reminders.ts
// Texto dos avisos de conta a vencer.

import { formatCurrency } from "./format";

export interface DueReminder {
  id: string;
  title: string;
  amountCents: number;
  dueDate: string; // YYYY-MM-DD
  /** false = vence amanhã */
  isToday: boolean;
}

export interface PushMessage {
  title: string;
  body: string;
  /** Tela que abre ao tocar */
  url: string;
  /** Um aviso novo com a mesma marca substitui o anterior, em vez de repetir */
  tag: string;
}

const MAX_NAMES = 3;

function listNames(items: DueReminder[]): string {
  const names = items.slice(0, MAX_NAMES).map((i) => i.title);
  const rest = items.length - names.length;
  if (rest > 0) return `${names.join(", ")} e mais ${rest}`;
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} e ${names.at(-1)}` : names[0];
}

const sum = (items: DueReminder[]) => items.reduce((total, i) => total + i.amountCents, 0);

/** Um aviso só por dia, juntando o que vence hoje e amanhã. null = nada a avisar. */
export function buildReminderMessage(reminders: DueReminder[], today: string): PushMessage | null {
  if (reminders.length === 0) return null;

  const base = { url: "/calendario", tag: `contas-${today}` };
  if (reminders.length === 1) {
    const [only] = reminders;
    return {
      ...base,
      title: `${only.title} vence ${only.isToday ? "hoje" : "amanhã"}`,
      body: formatCurrency(only.amountCents),
    };
  }

  const dueToday = reminders.filter((r) => r.isToday);
  const dueTomorrow = reminders.filter((r) => !r.isToday);
  const lines = [
    dueToday.length > 0 && `Hoje: ${listNames(dueToday)}, ${formatCurrency(sum(dueToday))}`,
    dueTomorrow.length > 0 && `Amanhã: ${listNames(dueTomorrow)}, ${formatCurrency(sum(dueTomorrow))}`,
  ];
  const when =
    dueTomorrow.length === 0 ? "hoje" : dueToday.length === 0 ? "amanhã" : "até amanhã";
  return { ...base, title: `${reminders.length} contas vencem ${when}`, body: lines.filter(Boolean).join("\n") };
}
