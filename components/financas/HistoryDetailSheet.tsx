"use client";

import React from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { MoneyText } from "@/components/ui/MoneyText";
import { getEntryTitle, isCardPurchase, isInvoicePayment, sumCents } from "@/utils/finance";
import { formatDate } from "@/utils/format";
import type { HistoryData, HistoryEntry } from "@/types/types";

/** Observação escrita pela pessoa. A captura automática guarda dados técnicos no mesmo campo. */
function getUserNote(notes: string | null): string | null {
  if (!notes) return null;
  try {
    return typeof JSON.parse(notes) === "object" ? null : notes;
  } catch {
    return notes;
  }
}

function getKindLabel(entry: HistoryEntry): string {
  if (entry.type === "transfer") return "Transferência entre contas";
  if (entry.type === "income") return "Entrada";
  if (isInvoicePayment(entry)) return "Pagamento de fatura";
  return isCardPurchase(entry) ? "Compra no cartão" : "Gasto";
}

interface HistoryDetailSheetProps {
  entry: HistoryEntry;
  data: HistoryData;
  onClose: () => void;
  onEdit: () => void;
}

export function HistoryDetailSheet({ entry, data, onClose, onEdit }: HistoryDetailSheetProps) {
  const accountName = (id: string | null) => data.accounts.find((a) => a.id === id)?.name;
  const isPurchase = isCardPurchase(entry);
  const installments = entry.installmentGroupId
    ? data.entries.filter((e) => e.installmentGroupId === entry.installmentGroupId)
    : [];

  const status = isPurchase
    ? "Entra na fatura"
    : entry.status === "pending"
      ? "Pendente"
      : entry.type === "income"
        ? "Recebido"
        : entry.type === "transfer"
          ? "Feita"
          : "Pago";

  const rows: [string, React.ReactNode][] = [
    ["Tipo", getKindLabel(entry)],
    ["Data", formatDate(entry.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })],
    ["Situação", status],
  ];
  if (entry.type === "transfer") {
    rows.push(
      ["Saiu de", accountName(entry.bankAccountId) ?? "Conta excluída"],
      ["Entrou em", accountName(entry.transferToAccountId) ?? "Conta excluída"]
    );
  } else {
    if (!isInvoicePayment(entry)) rows.push(["Categoria", data.categories.find((c) => c.id === entry.categoryId)?.name ?? "Sem categoria"]);
    if (isPurchase) {
      rows.push(["Cartão", data.cards.find((c) => c.id === entry.creditCardId)?.name ?? "Cartão excluído"]);
    } else {
      rows.push([
        entry.type === "income" ? "Entrou em" : "Saiu de",
        accountName(entry.bankAccountId) ?? "Conta não informada",
      ]);
    }
  }
  if (entry.installmentNumber) {
    rows.push([
      "Parcela",
      <>
        {entry.installmentNumber} de {entry.installmentTotal}
        {installments.length === entry.installmentTotal && (
          <>
            , total de <MoneyText cents={sumCents(installments)} />
          </>
        )}
      </>,
    ]);
  }
  if (entry.recurrenceId) rows.push(["Conta fixa", "Sim"]);
  rows.push([
    "Registrado",
    `${new Date(entry.createdAt).toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "America/Sao_Paulo",
    })}${entry.source === "auto" ? ", pelo aviso do banco" : ""}`,
  ]);
  const note = getUserNote(entry.notes);
  if (note) rows.push(["Observação", note]);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={getEntryTitle(entry)}
      footer={
        <Button variant="secondary" size="lg" className="w-full" onClick={onEdit}>
          Editar ou excluir
        </Button>
      }
    >
      <p className={`text-3xl font-semibold tabular ${entry.type === "income" ? "text-income" : ""}`}>
        <MoneyText cents={entry.amountCents} prefix={entry.type === "income" ? "+" : ""} />
      </p>
      <dl className="mt-4 divide-y divide-border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6 py-3 text-sm">
            <dt className="text-muted shrink-0">{label}</dt>
            <dd className="text-right min-w-0 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
