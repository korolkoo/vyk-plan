"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { FormFooter } from "./FormFooter";
import { Input } from "./Input";
import { Modal } from "./Modal";
import { MoneyInput } from "./MoneyInput";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";

export interface FundEntrySheetProps {
  title: string;
  description?: string;
  onSave: (entry: {
    amountCents: number;
    date: string;
    note: string | null;
  }) => Promise<{ success: boolean; error?: string }>;
  onClose: () => void;
  onSuccess: () => void;
}

/** Guardar dinheiro em uma reserva dos dois (casamento ou empresa). */
export function FundEntrySheet({ title, description, onSave, onClose, onSuccess }: FundEntrySheetProps) {
  const [cents, setCents] = useState(0);
  const [date, setDate] = useState(() => getLocalTodayDateString());
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const canSave = cents > 0 && !!date;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    try {
      setIsSaving(true);
      const res = await onSave({ amountCents: cents, date, note: note.trim() || null });
      if (!res.success) throw new Error(res.error);
      toast.success("Valor guardado");
      onSuccess();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível salvar. Tente de novo."));
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={title}
      description={description}
      maxWidth="sm"
      footer={<FormFooter form="fund-form" label="Guardar" isLoading={isSaving} disabled={!canSave} />}
    >
      <form id="fund-form" onSubmit={handleSubmit} className="space-y-5">
        <MoneyInput id="fund-amount" label="Valor" size="lg" cents={cents} onChange={setCents} autoFocus />
        <Input id="fund-date" label="Dia" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Input
          id="fund-note"
          label="Observação (opcional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </form>
    </Modal>
  );
}
