import assert from "node:assert/strict";
import { test } from "node:test";
import { buildReminderMessage, type DueReminder } from "../utils/reminders";

const TODAY = "2026-12-28";
const bill = (title: string, amountCents: number, isToday: boolean): DueReminder => ({
  id: title,
  title,
  amountCents,
  isToday,
  dueDate: isToday ? TODAY : "2026-12-29",
});
// O formato de moeda usa um espaço especial
const plain = (text?: string) => text?.replace(/\u00a0/g, " ");

test("sem nada a vencer, não há aviso", () => {
  assert.equal(buildReminderMessage([], TODAY), null);
});

test("uma conta aparece pelo nome, com o valor", () => {
  const message = buildReminderMessage([bill("Dentista", 12550, false)], TODAY);
  assert.equal(message?.title, "Dentista vence amanhã");
  assert.equal(plain(message?.body), "R$ 125,50");
});

test("várias contas viram um aviso só, separado por dia", () => {
  const message = buildReminderMessage(
    [bill("Aluguel", 145000, true), bill("Internet", 9990, true), bill("Academia", 11990, false)],
    TODAY
  );
  assert.equal(message?.title, "3 contas vencem até amanhã");
  assert.equal(plain(message?.body), "Hoje: Aluguel e Internet, R$ 1.549,90\nAmanhã: Academia, R$ 119,90");
});

test("lista longa mostra três nomes e soma tudo", () => {
  const bills = ["A", "B", "C", "D", "E"].map((name) => bill(name, 1000, true));
  const message = buildReminderMessage(bills, TODAY);
  assert.equal(message?.title, "5 contas vencem hoje");
  assert.equal(plain(message?.body), "Hoje: A, B, C e mais 2, R$ 50,00");
});

test("o aviso do mesmo dia substitui o anterior", () => {
  const bills = [bill("Aluguel", 1, true)];
  assert.equal(buildReminderMessage(bills, TODAY)?.tag, buildReminderMessage(bills, TODAY)?.tag);
  assert.notEqual(buildReminderMessage(bills, TODAY)?.tag, buildReminderMessage(bills, "2026-12-29")?.tag);
});
