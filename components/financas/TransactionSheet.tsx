"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { Button } from "@/components/ui/Button";
import { Chip, ChipRow } from "@/components/ui/Chip";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { Input } from "@/components/ui/Input";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { deleteTransactionAction, updateTransactionAction } from "@/actions/transacoes";
import { formatDate } from "@/utils/format";
import { getErrorMessage } from "@/utils/errors";
import type { Category, TransactionType } from "@/types/types";

export interface EditableTransaction {
  id: string;
  description: string;
  amountCents: number;
  date: string;
  type: TransactionType;
  categoryId: string | null;
  isRecurring: boolean;
}

interface TransactionSheetProps {
  transaction: EditableTransaction;
  categories: Category[];
  onClose: () => void;
  onSuccess: () => void;
}

/** Edita ou exclui um lançamento. Usada no calendário e em Finanças. */
export function TransactionSheet({ transaction, categories, onClose, onSuccess }: TransactionSheetProps) {
  const [description, setDescription] = useState(transaction.description);
  const [cents, setCents] = useState(transaction.amountCents);
  const [categoryId, setCategoryId] = useState(transaction.categoryId);
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const canSave = description.trim() !== "" && cents > 0;
  const options = categories.filter((c) => c.kind === transaction.type);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    try {
      setIsSaving(true);
      await updateTransactionAction(transaction.id, {
        description: description.trim(),
        amountCents: cents,
        ...(transaction.type === "transfer" ? {} : { categoryId }),
      });
      toast.success("Alteração salva");
      onClose();
      onSuccess();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível salvar. Tente de novo."));
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteTransactionAction(transaction.id);
      toast.success("Lançamento excluído");
      onClose();
      onSuccess();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível excluir. Tente de novo."));
    }
  };

  return (
    <>
      <Modal
        isOpen
        onClose={onClose}
        title="Editar lançamento"
        description={formatDate(transaction.date, { day: "numeric", month: "long", year: "numeric" })}
        footer={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              className="text-expense px-3"
              onClick={() => setIsConfirmingDelete(true)}
              disabled={isSaving}
            >
              <Trash2 className="w-4 h-4" />
              Excluir
            </Button>
            <Button type="submit" form="edit-transaction" size="lg" className="flex-1" isLoading={isSaving} disabled={!canSave}>
              Salvar
            </Button>
          </div>
        }
      >
        <form id="edit-transaction" onSubmit={handleSave} className="space-y-5">
          <MoneyInput
            id="edit-amount"
            label="Valor"
            size="lg"
            cents={cents}
            onChange={setCents}
            helperText={transaction.isRecurring ? "A mudança vale só para este mês." : undefined}
          />
          <Input
            id="edit-description"
            label="Descrição"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          {transaction.type !== "transfer" && options.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Categoria</p>
              <ChipRow label="Categoria">
                {options.map((c) => (
                  <Chip
                    key={c.id}
                    selected={categoryId === c.id}
                    onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
                  >
                    <CategoryIcon icon={c.icon} color={categoryId === c.id ? undefined : c.color} />
                    {c.name}
                  </Chip>
                ))}
              </ChipRow>
            </div>
          )}
        </form>
      </Modal>

      <ConfirmModal
        isOpen={isConfirmingDelete}
        onClose={() => setIsConfirmingDelete(false)}
        onConfirm={handleDelete}
        title="Excluir lançamento?"
        description={`"${transaction.description}" será apagado e não dá para desfazer.`}
        confirmText="Excluir"
      />
    </>
  );
}
