"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { updateCompanySettingsAction } from "@/actions/empresa";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { getErrorMessage } from "@/utils/errors";

interface CompanySettingsModalProps {
  currentSettings: { targetLaunchDate: string | null; targetCapitalCents: number };
  onClose: () => void;
  onSuccess: () => void;
}

export function CompanySettingsModal({ currentSettings, onClose, onSuccess }: CompanySettingsModalProps) {
  const [targetLaunchDate, setTargetLaunchDate] = useState(currentSettings.targetLaunchDate ?? "");
  const [targetCapitalCents, setTargetCapitalCents] = useState(currentSettings.targetCapitalCents);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      const res = await updateCompanySettingsAction({
        targetLaunchDate: targetLaunchDate || null,
        targetCapitalCents,
      });
      if (!res.success) throw new Error(res.error);
      toast.success("Alteração salva");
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
      title="Data e valor para abrir"
      maxWidth="sm"
      footer={<FormFooter form="company-settings-form" label="Salvar" isLoading={isSaving} />}
    >
      <form id="company-settings-form" onSubmit={handleSubmit} className="space-y-5">
        <Input
          id="company-date"
          label="Quando querem abrir"
          type="date"
          value={targetLaunchDate}
          onChange={(e) => setTargetLaunchDate(e.target.value)}
        />
        <MoneyInput
          id="company-capital"
          label="Quanto precisam para começar"
          cents={targetCapitalCents}
          onChange={setTargetCapitalCents}
        />
      </form>
    </Modal>
  );
}
