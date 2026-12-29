"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { createGoalAction, deleteGoalAction, updateGoalAction, type GoalWithDetails } from "@/actions/metas";
import { GOAL_ICONS } from "@/components/metas/GoalIcon";
import { ColorPicker } from "@/components/ui/ColorPicker";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { getErrorMessage } from "@/utils/errors";

interface GoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  goalToEdit?: GoalWithDetails | null;
  onSuccess?: () => void;
}

const COLORS = [
  { name: "Azul vyk", hex: "#173B64" },
  { name: "Azul claro", hex: "#A3C5EB" },
  { name: "Roxo", hex: "#8A05BE" },
  { name: "Verde", hex: "#2F9E6F" },
  { name: "Amarelo", hex: "#E8A33D" },
  { name: "Vermelho", hex: "#E02424" },
  { name: "Azul", hex: "#005CA9" },
  { name: "Rosa", hex: "#DB2777" },
];

export function GoalModal({ isOpen, ...props }: GoalModalProps) {
  return isOpen ? <GoalForm {...props} /> : null;
}

function GoalForm({ onClose, goalToEdit, onSuccess }: Omit<GoalModalProps, "isOpen">) {
  const [name, setName] = useState(goalToEdit?.name ?? "");
  const [targetCents, setTargetCents] = useState(goalToEdit?.targetCents ?? 0);
  const [initialDepositCents, setInitialDepositCents] = useState(0);
  const [targetDate, setTargetDate] = useState(goalToEdit?.targetDate ?? "");
  const [icon, setIcon] = useState(goalToEdit?.icon || "Target");
  const [color, setColor] = useState(goalToEdit?.color || COLORS[0].hex);
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const canSave = name.trim() !== "" && targetCents > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    try {
      setIsSaving(true);
      const data = { name: name.trim(), targetCents, targetDate: targetDate || null, icon, color };
      const res = goalToEdit
        ? await updateGoalAction(goalToEdit.id, data)
        : await createGoalAction({ ...data, initialDepositCents });
      if (!res.success) throw new Error(res.error);
      toast.success(goalToEdit ? "Alteração salva" : "Meta criada");
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível salvar. Tente de novo."));
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!goalToEdit) return;
    try {
      const res = await deleteGoalAction(goalToEdit.id);
      if (!res.success) throw new Error(res.error);
      toast.success("Meta excluída");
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
      title={goalToEdit ? "Editar meta" : "Nova meta"}
      footer={
        <FormFooter
          form="goal-form"
          label={goalToEdit ? "Salvar" : "Criar meta"}
          isLoading={isSaving}
          disabled={!canSave}
          onDelete={goalToEdit ? () => setIsConfirmingDelete(true) : undefined}
        />
      }
    >
      <form id="goal-form" onSubmit={handleSubmit} className="space-y-5">
        <Input
          id="goal-name"
          label="Para quê?"
          placeholder="Viagem, faculdade, emergência"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus={!goalToEdit}
        />
        <MoneyInput id="goal-target" label="Quanto precisa" cents={targetCents} onChange={setTargetCents} />
        {!goalToEdit && (
          <MoneyInput
            id="goal-initial"
            label="Já tem guardado (opcional)"
            cents={initialDepositCents}
            onChange={setInitialDepositCents}
            helperText="Esse valor sai do seu Livre para gastar."
          />
        )}
        <Input
          id="goal-date"
          label="Até quando (opcional)"
          type="date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          helperText="Com uma data, o app calcula quanto guardar por mês."
        />

        <fieldset>
          <legend className="text-sm font-medium mb-1.5">Ícone</legend>
          <div className="grid grid-cols-6 gap-2">
            {GOAL_ICONS.map(({ name: value, icon: Icon, label }) => (
              <button
                key={value}
                type="button"
                aria-label={label}
                aria-pressed={icon === value}
                onClick={() => setIcon(value)}
                className={`h-11 flex items-center justify-center rounded-xl border transition-colors ${
                  icon === value
                    ? "bg-accent text-accent-foreground border-accent"
                    : "bg-background border-border text-muted hover:border-ring"
                }`}
              >
                <Icon className="w-5 h-5" />
              </button>
            ))}
          </div>
        </fieldset>
        <ColorPicker label="Cor" options={COLORS} value={color} onChange={setColor} />
      </form>

      <ConfirmModal
        isOpen={isConfirmingDelete}
        onClose={() => setIsConfirmingDelete(false)}
        onConfirm={handleDelete}
        title="Excluir meta?"
        description={`"${goalToEdit?.name}" e todo o histórico dela são apagados. Não dá para desfazer.`}
        confirmText="Excluir"
      />
    </Modal>
  );
}
