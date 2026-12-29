"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { contributeGoalAction, withdrawGoalAction, type GoalWithDetails } from "@/actions/metas";
import { Chip } from "@/components/ui/Chip";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { MoneyText } from "@/components/ui/MoneyText";
import { Segmented } from "@/components/ui/Segmented";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { formatCurrency } from "@/utils/format";

type Mode = "deposit" | "withdraw";

interface ContributeGoalModalProps {
  goal: GoalWithDetails | null;
  onClose: () => void;
  onSuccess?: () => void;
  initialMode?: Mode;
}

export function ContributeGoalModal({ goal, ...props }: ContributeGoalModalProps) {
  return goal ? <ContributeForm goal={goal} {...props} /> : null;
}

function ContributeForm({
  goal,
  onClose,
  onSuccess,
  initialMode = "deposit",
}: ContributeGoalModalProps & { goal: GoalWithDetails }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [cents, setCents] = useState(0);
  const [date, setDate] = useState(() => getLocalTodayDateString());
  const [note, setNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const isDeposit = mode === "deposit";
  const isTooMuch = !isDeposit && cents > goal.savedCents;
  const canSave = cents > 0 && !!date && !isTooMuch;
  const missingCents = Math.max(0, goal.targetCents - goal.savedCents);
  const shortcuts = isDeposit
    ? [
        { label: "Valor do mês", cents: Math.min(goal.recommendedMonthlyCents ?? 0, missingCents) },
        { label: "Tudo que falta", cents: missingCents },
      ]
    : [{ label: "Tudo", cents: goal.savedCents }];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    try {
      setIsSaving(true);
      const data = { goalId: goal.id, amountCents: cents, date, note: note.trim() || null };
      const res = isDeposit
        ? await contributeGoalAction(data)
        : await withdrawGoalAction({ ...data, note: data.note ?? "Retirada" });
      if (!res.success) throw new Error(res.error);
      toast.success(isDeposit ? `Guardado em ${goal.name}` : `Retirado de ${goal.name}`);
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
      title={goal.name}
      maxWidth="sm"
      footer={
        <FormFooter
          form="contribute-form"
          label={isDeposit ? "Guardar" : "Retirar"}
          isLoading={isSaving}
          disabled={!canSave}
        />
      }
    >
      <form id="contribute-form" onSubmit={handleSubmit} className="space-y-5">
        <Segmented<Mode>
          label="O que fazer"
          options={[
            { value: "deposit", label: "Guardar" },
            { value: "withdraw", label: "Retirar" },
          ]}
          value={mode}
          onChange={setMode}
        />

        <div className="space-y-3">
          <MoneyInput
            id="contribute-amount"
            label="Valor"
            size="lg"
            cents={cents}
            onChange={setCents}
            error={isTooMuch ? `Só tem ${formatCurrency(goal.savedCents)} guardado` : undefined}
            autoFocus
          />
          <div className="flex flex-wrap gap-2">
            {shortcuts
              .filter((s) => s.cents > 0)
              .map((s) => (
                <Chip key={s.label} selected={cents === s.cents} onClick={() => setCents(s.cents)}>
                  {s.label}
                  <MoneyText cents={s.cents} className="opacity-80" />
                </Chip>
              ))}
          </div>
        </div>

        <Input
          id="contribute-date"
          label="Dia"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <Input
          id="contribute-note"
          label="Observação (opcional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </form>
    </Modal>
  );
}
