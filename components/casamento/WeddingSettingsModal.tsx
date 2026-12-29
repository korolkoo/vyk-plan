"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { updateWeddingSettingsAction } from "@/actions/casamento";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { getErrorMessage } from "@/utils/errors";

interface WeddingSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentDate: string | null;
  currentBudgetCents: number | null;
  onSuccess?: () => void;
}

export function WeddingSettingsModal({ isOpen, ...props }: WeddingSettingsModalProps) {
  return isOpen ? <WeddingSettingsForm {...props} /> : null;
}

function WeddingSettingsForm({
  onClose,
  currentDate,
  currentBudgetCents,
  onSuccess,
}: Omit<WeddingSettingsModalProps, "isOpen">) {
  const [weddingDate, setWeddingDate] = useState(currentDate ?? "");
  const [budgetCents, setBudgetCents] = useState(currentBudgetCents ?? 0);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      const res = await updateWeddingSettingsAction({
        weddingDate: weddingDate || null,
        totalBudgetCents: budgetCents || null,
      });
      if (!res.success) throw new Error(res.error);
      toast.success("Alteração salva");
      onSuccess?.();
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
      title="Data e orçamento"
      maxWidth="sm"
      footer={<FormFooter form="wedding-settings-form" label="Salvar" isLoading={isSaving} />}
    >
      <form id="wedding-settings-form" onSubmit={handleSubmit} className="space-y-5">
        <Input
          id="wedding-date"
          label="Dia do casamento"
          type="date"
          value={weddingDate}
          onChange={(e) => setWeddingDate(e.target.value)}
        />
        <MoneyInput
          id="wedding-budget"
          label="Quanto pretendem gastar"
          cents={budgetCents}
          onChange={setBudgetCents}
          helperText="Se os fornecedores passarem desse valor, vale a soma deles."
        />
      </form>
    </Modal>
  );
}
