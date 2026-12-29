"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { createCompanyCostAction, type CompanySummaryData } from "@/actions/empresa";
import { Chip } from "@/components/ui/Chip";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Switch } from "@/components/ui/Switch";
import { getErrorMessage } from "@/utils/errors";

export type CompanyCost = CompanySummaryData["costItems"][number];

export const COST_CATEGORIES: Record<CompanyCost["category"], string> = {
  operating: "Dia a dia",
  legal: "CNPJ e jurídico",
  equipment: "Equipamentos",
  marketing: "Divulgação",
};

export function CompanyCostModal({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [name, setName] = useState("");
  const [cents, setCents] = useState(0);
  const [category, setCategory] = useState<CompanyCost["category"]>("operating");
  const [isPaid, setIsPaid] = useState(false);
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const canSave = name.trim() !== "" && cents > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    try {
      setIsSaving(true);
      const res = await createCompanyCostAction({
        name: name.trim(),
        category,
        amountCents: cents,
        status: isPaid ? "paid" : "planned",
        notes: notes.trim() || null,
      });
      if (!res.success) throw new Error(res.error);
      toast.success("Custo adicionado");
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
      title="Novo custo"
      footer={<FormFooter form="company-cost-form" label="Adicionar" isLoading={isSaving} disabled={!canSave} />}
    >
      <form id="company-cost-form" onSubmit={handleSubmit} className="space-y-5">
        <Input
          id="company-cost-name"
          label="O que é"
          placeholder="Domínio, registro, computador"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <MoneyInput id="company-cost-amount" label="Valor" cents={cents} onChange={setCents} />
        <fieldset>
          <legend className="text-sm font-medium mb-1.5">Tipo</legend>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(COST_CATEGORIES) as CompanyCost["category"][]).map((value) => (
              <Chip key={value} selected={category === value} onClick={() => setCategory(value)}>
                {COST_CATEGORIES[value]}
              </Chip>
            ))}
          </div>
        </fieldset>
        <Switch label="Já pagamos" checked={isPaid} onChange={setIsPaid} />
        <Input
          id="company-cost-notes"
          label="Observação (opcional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </Modal>
  );
}
