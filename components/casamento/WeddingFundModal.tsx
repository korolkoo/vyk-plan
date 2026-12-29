"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { PiggyBank, Trash2 } from "lucide-react";
import { deleteWeddingFundEntryAction, type WeddingFundEntryItem } from "@/actions/casamento";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { EmptyState } from "@/components/ui/EmptyState";
import { EntryList } from "@/components/ui/EntryRow";
import { Modal } from "@/components/ui/Modal";
import { MoneyText } from "@/components/ui/MoneyText";
import { getErrorMessage } from "@/utils/errors";
import { formatDate } from "@/utils/format";

interface WeddingFundModalProps {
  entries: WeddingFundEntryItem[];
  onClose: () => void;
  onAdd: () => void;
  onSuccess: () => void;
}

/** Tudo que já foi guardado para o casamento. */
export function WeddingFundModal({ entries, onClose, onAdd, onSuccess }: WeddingFundModalProps) {
  const [toDelete, setToDelete] = useState<WeddingFundEntryItem | null>(null);

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      const res = await deleteWeddingFundEntryAction(toDelete.id);
      if (!res.success) throw new Error(res.error);
      toast.success("Registro excluído");
      onSuccess();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível excluir. Tente de novo."));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Dinheiro guardado"
      description="Fica na poupança de cada um. Aqui é só o controle."
      footer={
        <Button size="lg" className="w-full" onClick={onAdd}>
          Guardar mais
        </Button>
      }
    >
      {entries.length === 0 ? (
        <EmptyState icon={PiggyBank} title="Nada guardado ainda" />
      ) : (
        <EntryList>
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center gap-2 min-h-16 pl-4 pr-1.5 bg-background">
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium truncate">{entry.note || "Guardado"}</span>
                <span className="block text-xs text-muted truncate mt-0.5">
                  {formatDate(entry.date)}
                  {entry.linkedTransactionId && " · veio de um lançamento"}
                </span>
              </span>
              <span className="text-sm font-semibold tabular text-income">
                <MoneyText cents={entry.amountCents} prefix="+" />
              </span>
              <button
                type="button"
                onClick={() => setToDelete(entry)}
                aria-label={`Excluir registro de ${formatDate(entry.date)}`}
                className="w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-expense"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </EntryList>
      )}

      <ConfirmModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
        title="Excluir registro?"
        description="O valor sai da reserva do casamento para vocês dois."
        confirmText="Excluir"
      />
    </Modal>
  );
}
