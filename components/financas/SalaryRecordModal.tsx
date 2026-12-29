"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { createSalaryRecordAction, updateSalaryRecordAction } from "@/actions/salarios";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Switch } from "@/components/ui/Switch";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import type { SalaryRecord } from "@/types/types";

interface SalaryRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  recordToEdit?: SalaryRecord | null;
}

export function SalaryRecordModal({ isOpen, ...props }: SalaryRecordModalProps) {
  return isOpen ? <SalaryRecordForm {...props} /> : null;
}

function SalaryRecordForm({ onClose, onSuccess, recordToEdit }: Omit<SalaryRecordModalProps, "isOpen">) {
  const [title, setTitle] = useState(recordToEdit?.title ?? "");
  const [company, setCompany] = useState(recordToEdit?.company ?? "");
  const [cents, setCents] = useState(recordToEdit?.amountCents ?? 0);
  const [startDate, setStartDate] = useState(() => recordToEdit?.startDate ?? getLocalTodayDateString());
  const [endDate, setEndDate] = useState(recordToEdit?.endDate ?? "");
  const [isCurrent, setIsCurrent] = useState(!recordToEdit?.endDate);
  const [notes, setNotes] = useState(recordToEdit?.notes ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const isEndBeforeStart = !isCurrent && !!endDate && endDate < startDate;
  const canSave =
    title.trim() !== "" &&
    company.trim() !== "" &&
    cents > 0 &&
    !!startDate &&
    (isCurrent || !!endDate) &&
    !isEndBeforeStart;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    try {
      setIsSaving(true);
      const data = {
        title: title.trim(),
        company: company.trim(),
        amountCents: cents,
        startDate,
        endDate: isCurrent ? null : endDate,
        notes: notes.trim() || null,
      };
      if (recordToEdit) await updateSalaryRecordAction(recordToEdit.id, data);
      else await createSalaryRecordAction(data);
      toast.success(recordToEdit ? "Alteração salva" : "Cargo adicionado");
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
      title={recordToEdit ? "Editar cargo" : "Novo cargo"}
      footer={
        <FormFooter
          form="salary-form"
          label={recordToEdit ? "Salvar" : "Adicionar"}
          isLoading={isSaving}
          disabled={!canSave}
        />
      }
    >
      <form id="salary-form" onSubmit={handleSubmit} className="space-y-5">
        <Input
          id="salary-title"
          label="Cargo"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus={!recordToEdit}
        />
        <Input id="salary-company" label="Empresa" value={company} onChange={(e) => setCompany(e.target.value)} />
        <MoneyInput id="salary-amount" label="Salário por mês" cents={cents} onChange={setCents} />
        <Input
          id="salary-start"
          label="Começou em"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <Switch label="É o cargo atual" checked={isCurrent} onChange={setIsCurrent} />
        {!isCurrent && (
          <Input
            id="salary-end"
            label="Terminou em"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            error={isEndBeforeStart ? "Precisa ser depois do início" : undefined}
          />
        )}
        <Input
          id="salary-notes"
          label="Observação (opcional)"
          placeholder="Promoção, reajuste"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}
