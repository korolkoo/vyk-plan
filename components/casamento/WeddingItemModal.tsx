"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import {
  createWeddingItemAction,
  deleteWeddingItemAction,
  updateWeddingItemAction,
  type WeddingItemWithInstallments,
} from "@/actions/casamento";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { formatCurrency } from "@/utils/format";

type ItemStatus = WeddingItemWithInstallments["status"];

interface WeddingItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemToEdit?: WeddingItemWithInstallments | null;
  onSuccess?: () => void;
}

const INSTALLMENT_OPTIONS = Array.from({ length: 24 }, (_, i) => i + 1);

export function WeddingItemModal({ isOpen, ...props }: WeddingItemModalProps) {
  return isOpen ? <WeddingItemForm {...props} /> : null;
}

function WeddingItemForm({ onClose, itemToEdit, onSuccess }: Omit<WeddingItemModalProps, "isOpen">) {
  const [name, setName] = useState(itemToEdit?.name ?? "");
  const [supplier, setSupplier] = useState(itemToEdit?.supplier ?? "");
  const [contact, setContact] = useState(itemToEdit?.contact ?? "");
  const [totalCents, setTotalCents] = useState(itemToEdit?.totalCents ?? 0);
  const [status, setStatus] = useState<ItemStatus>(itemToEdit?.status ?? "closed");
  const [installmentsCount, setInstallmentsCount] = useState(1);
  const [firstDueDate, setFirstDueDate] = useState(() => getLocalTodayDateString());
  const [notes, setNotes] = useState(itemToEdit?.notes ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const asksInstallments = !itemToEdit && status !== "paid";
  const canSave = name.trim() !== "" && totalCents > 0 && (!asksInstallments || !!firstDueDate);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    try {
      setIsSaving(true);
      const data = {
        name: name.trim(),
        supplier: supplier.trim() || null,
        contact: contact.trim() || null,
        totalCents,
        status,
        notes: notes.trim() || null,
      };
      const res = itemToEdit
        ? await updateWeddingItemAction(itemToEdit.id, data)
        : await createWeddingItemAction({ ...data, installmentsCount, firstDueDate });
      if (!res.success) throw new Error(res.error);
      toast.success(itemToEdit ? "Alteração salva" : "Fornecedor adicionado");
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível salvar. Tente de novo."));
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!itemToEdit) return;
    try {
      const res = await deleteWeddingItemAction(itemToEdit.id);
      if (!res.success) throw new Error(res.error);
      toast.success("Fornecedor excluído");
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível excluir. Tente de novo."));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={itemToEdit ? "Editar fornecedor" : "Novo fornecedor"}
      footer={
        <FormFooter
          form="wedding-item-form"
          label={itemToEdit ? "Salvar" : "Adicionar"}
          isLoading={isSaving}
          disabled={!canSave}
          onDelete={itemToEdit ? () => setIsConfirmingDelete(true) : undefined}
        />
      }
    >
      <form id="wedding-item-form" onSubmit={handleSubmit} className="space-y-5">
        <Input
          id="wedding-item-name"
          label="O que é"
          placeholder="Buffet, fotógrafo, decoração"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus={!itemToEdit}
        />
        <MoneyInput id="wedding-item-total" label="Valor total" cents={totalCents} onChange={setTotalCents} />

        <div className="space-y-1.5">
          <p className="text-sm font-medium">Situação</p>
          <Segmented<ItemStatus>
            label="Situação"
            options={[
              { value: "quoting", label: "Orçando" },
              { value: "closed", label: "Fechado" },
              { value: "paid", label: "Pago" },
            ]}
            value={status}
            onChange={setStatus}
          />
        </div>

        {asksInstallments && (
          <>
            <Select
              id="wedding-item-installments"
              label="Pagamento"
              value={installmentsCount}
              onChange={(e) => setInstallmentsCount(Number(e.target.value))}
              helperText={
                installmentsCount > 1 && totalCents > 0
                  ? `${installmentsCount} parcelas de cerca de ${formatCurrency(
                      Math.round(totalCents / installmentsCount)
                    )}`
                  : undefined
              }
            >
              {INSTALLMENT_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n === 1 ? "De uma vez" : `Em ${n} parcelas mensais`}
                </option>
              ))}
            </Select>
            <Input
              id="wedding-item-first-due"
              label={installmentsCount > 1 ? "Primeira parcela vence em" : "Vence em"}
              type="date"
              value={firstDueDate}
              onChange={(e) => setFirstDueDate(e.target.value)}
            />
          </>
        )}

        <Input
          id="wedding-item-supplier"
          label="Empresa ou pessoa (opcional)"
          value={supplier}
          onChange={(e) => setSupplier(e.target.value)}
        />
        <Input
          id="wedding-item-contact"
          label="Contato (opcional)"
          placeholder="Telefone, WhatsApp ou e-mail"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
        />
        <Input
          id="wedding-item-notes"
          label="Observação (opcional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>

      <ConfirmModal
        isOpen={isConfirmingDelete}
        onClose={() => setIsConfirmingDelete(false)}
        onConfirm={handleDelete}
        title="Excluir fornecedor?"
        description={`"${itemToEdit?.name}" e as parcelas dele são apagados para vocês dois. Não dá para desfazer.`}
        confirmText="Excluir"
      />
    </Modal>
  );
}
