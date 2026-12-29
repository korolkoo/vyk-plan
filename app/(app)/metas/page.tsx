"use client";

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Pencil, Plus, Target } from "lucide-react";
import { getGoalsAction, type GoalWithDetails } from "@/actions/metas";
import { ContributeGoalModal } from "@/components/metas/ContributeGoalModal";
import { GoalDetailsModal } from "@/components/metas/GoalDetailsModal";
import { GoalIcon } from "@/components/metas/GoalIcon";
import { GoalModal } from "@/components/metas/GoalModal";
import { Button } from "@/components/ui/Button";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { HeroPanel } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { getErrorMessage } from "@/utils/errors";
import { calculatePercentage, formatDate } from "@/utils/format";

type OpenModal =
  | { kind: "form"; goalId: string | null }
  | { kind: "details"; goalId: string }
  | { kind: "contribute"; goalId: string; mode: "deposit" | "withdraw" };

function GoalCard({ goal, onOpen }: { goal: GoalWithDetails; onOpen: (modal: OpenModal) => void }) {
  const progress = calculatePercentage(goal.savedCents, goal.targetCents);
  const missingCents = Math.max(0, goal.targetCents - goal.savedCents);
  const isDone = missingCents === 0;

  return (
    <article className="rounded-card border border-border bg-surface p-4">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 shrink-0 rounded-xl border border-border bg-background flex items-center justify-center">
          <GoalIcon name={goal.icon} color={goal.color} />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="font-semibold truncate">{goal.name}</h2>
          <p className="text-sm text-muted">
            {goal.targetDate
              ? `Até ${formatDate(goal.targetDate, { day: undefined, month: "long", year: "numeric" })}`
              : "Sem prazo"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpen({ kind: "form", goalId: goal.id })}
          aria-label={`Editar ${goal.name}`}
          className="-mr-2.5 -mt-1.5 w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-foreground"
        >
          <Pencil className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-3">
        <p className="text-xl font-semibold tabular">
          <MoneyText cents={goal.savedCents} />
        </p>
        <p className="text-sm text-muted tabular">
          de <MoneyText cents={goal.targetCents} />
        </p>
      </div>
      <ProgressBar value={progress} size="md" color={isDone ? "income" : "accent"} className="mt-2" />
      <p className="mt-2 text-sm text-muted">
        {isDone ? (
          <span className="text-income font-medium">Meta alcançada</span>
        ) : goal.recommendedMonthlyCents ? (
          <>
            Guarde <MoneyText cents={goal.recommendedMonthlyCents} className="text-foreground font-medium" /> por mês
            para chegar a tempo
          </>
        ) : (
          <>
            Faltam <MoneyText cents={missingCents} />
          </>
        )}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => onOpen({ kind: "details", goalId: goal.id })}>
          Histórico
        </Button>
        <Button onClick={() => onOpen({ kind: "contribute", goalId: goal.id, mode: isDone ? "withdraw" : "deposit" })}>
          {isDone ? "Usar" : "Guardar"}
        </Button>
      </div>
    </article>
  );
}

export default function MetasPage() {
  const [data, setData] = useState<{ goals: GoalWithDetails[]; savedCents: number; targetCents: number } | null>(null);
  const [modal, setModal] = useState<OpenModal | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await getGoalsAction();
      if (!res.success || !res.goals) throw new Error(res.error);
      setData({
        goals: res.goals,
        savedCents: res.totalSavedCents ?? 0,
        targetCents: res.totalTargetCents ?? 0,
      });
    } catch (err: unknown) {
      setData((current) => current ?? { goals: [], savedCents: 0, targetCents: 0 });
      toast.error(getErrorMessage(err, "Não foi possível carregar as metas"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadData();
  }, [loadData]);
  useOnDataRefresh(loadData);

  const selectedGoal = data?.goals.find((g) => g.id === modal?.goalId) ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Metas"
        actions={
          <Button variant="secondary" onClick={() => setModal({ kind: "form", goalId: null })}>
            <Plus className="w-4 h-4" />
            Nova meta
          </Button>
        }
      />

      {!data ? (
        <ListSkeleton rows={4} />
      ) : data.goals.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={Target}
            title="Nenhuma meta ainda"
            description="Separe dinheiro para uma viagem, a faculdade ou uma emergência."
            action={<Button onClick={() => setModal({ kind: "form", goalId: null })}>Criar meta</Button>}
          />
        </div>
      ) : (
        <>
          <HeroPanel>
            <p className="text-sm text-powder">Guardado nas metas</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight tabular">
              <MoneyText cents={data.savedCents} className="!text-inherit" />
            </p>
            <p className="mt-1 text-sm text-powder">
              {calculatePercentage(data.savedCents, data.targetCents)}% de{" "}
              <MoneyText cents={data.targetCents} className="!text-inherit" />
            </p>
          </HeroPanel>
          <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 gap-4 items-start">
            {data.goals.map((goal) => (
              <GoalCard key={goal.id} goal={goal} onOpen={setModal} />
            ))}
          </div>
        </>
      )}

      <GoalModal
        isOpen={modal?.kind === "form"}
        onClose={() => setModal(null)}
        goalToEdit={selectedGoal}
        onSuccess={loadData}
      />
      {modal?.kind === "details" && selectedGoal && (
        <GoalDetailsModal
          goal={selectedGoal}
          onClose={() => setModal(null)}
          onContribute={(mode) => setModal({ kind: "contribute", goalId: selectedGoal.id, mode })}
          onSuccess={loadData}
        />
      )}
      <ContributeGoalModal
        goal={modal?.kind === "contribute" ? selectedGoal : null}
        initialMode={modal?.kind === "contribute" ? modal.mode : undefined}
        onClose={() => setModal(null)}
        onSuccess={loadData}
      />
    </div>
  );
}
