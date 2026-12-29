"use client";

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Pause, Play, Plus, Repeat } from "lucide-react";
import { getCategoriesAction } from "@/actions/categorias";
import {
  deleteRecurrenceAction,
  getRecurrencesAction,
  toggleRecurrenceActiveAction,
} from "@/actions/recorrencias";
import { RecurrenceModal } from "@/components/financas/RecurrenceModal";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList } from "@/components/ui/EntryRow";
import { StatRow } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { getLocalCurrentMonthString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { getAverageMonthlyCents, type RecurrenceRule } from "@/utils/recurrences";
import type { Category, Recurrence } from "@/types/types";

const toRule = (rule: Recurrence): RecurrenceRule => ({
  ...rule,
  calculationMode: rule.calculationMode ?? "fixed",
  dailyRateCents: rule.dailyRateCents ?? null,
  applicableDays: rule.applicableDays ?? null,
  exemptMonths: rule.exemptMonths ?? null,
  billingShift: rule.billingShift ?? 0,
});

function describeRule(rule: Recurrence, categories: Category[]): string {
  const day = rule.dayOfMonth === 0 ? "5º dia útil" : `Dia ${rule.dayOfMonth}`;
  return [
    rule.calculationMode === "per_day" ? `${day}, por dia de aula` : day,
    categories.find((c) => c.id === rule.categoryId)?.name,
    !rule.active && "pausada",
  ]
    .filter(Boolean)
    .join(" · ");
}

function RecurrencesContent() {
  const [data, setData] = useState<{ rules: Recurrence[]; categories: Category[] } | null>(null);
  const [modal, setModal] = useState<{ rule: Recurrence | null } | null>(null);
  const [toDelete, setToDelete] = useState<Recurrence | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [rules, categories] = await Promise.all([getRecurrencesAction(), getCategoriesAction()]);
      setData({ rules, categories });
    } catch (err: unknown) {
      setData((current) => current ?? { rules: [], categories: [] });
      toast.error(getErrorMessage(err, "Não foi possível carregar as contas fixas"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadData();
  }, [loadData]);

  const handleToggleActive = async (rule: Recurrence) => {
    try {
      await toggleRecurrenceActiveAction(rule.id, !rule.active);
      toast.success(rule.active ? `${rule.description} pausada` : `${rule.description} voltou a valer`);
      await loadData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível atualizar. Tente de novo."));
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteRecurrenceAction(toDelete.id);
      toast.success("Conta fixa excluída");
      await loadData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível excluir. Tente de novo."));
    }
  };

  const rules = data?.rules ?? [];
  // Média do ano: o transporte muda de valor a cada mês e some nas férias
  const [month] = useState(() => getLocalCurrentMonthString());
  const averageOf = (type: Recurrence["type"]) =>
    rules.filter((r) => r.active && r.type === type).reduce((sum, r) => sum + getAverageMonthlyCents(toRule(r), month), 0);

  const renderGroup = (title: string, items: Recurrence[]) =>
    items.length > 0 && (
      <Section title={title}>
        <EntryList>
          {items.map((rule) => (
            <li key={rule.id} className="flex items-center">
              <button
                type="button"
                onClick={() => setModal({ rule })}
                className={`flex-1 min-w-0 min-h-17 flex items-center gap-3 pl-4 pr-1 py-2.5 text-left hover:bg-background/60 transition-colors ${
                  rule.active ? "" : "opacity-60"
                }`}
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium truncate">{rule.description}</span>
                  <span className="block text-xs text-muted truncate mt-0.5">
                    {describeRule(rule, data?.categories ?? [])}
                  </span>
                </span>
                <span
                  className={`text-right text-sm font-semibold tabular ${rule.type === "income" ? "text-income" : ""}`}
                >
                  <MoneyText
                    cents={rule.calculationMode === "per_day" ? rule.dailyRateCents || rule.amountCents : rule.amountCents}
                  />
                  {rule.calculationMode === "per_day" && (
                    <span className="block text-xs font-normal text-muted">por dia</span>
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleActive(rule)}
                aria-label={rule.active ? `Pausar ${rule.description}` : `Voltar a usar ${rule.description}`}
                className="shrink-0 mr-1.5 w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-foreground"
              >
                {rule.active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
            </li>
          ))}
        </EntryList>
      </Section>
    );

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader
        title="Contas fixas"
        description="Entram sozinhas no calendário todo mês."
        backHref="/financas"
        backLabel="Finanças"
        actions={
          <Button variant="secondary" onClick={() => setModal({ rule: null })}>
            <Plus className="w-4 h-4" />
            Nova
          </Button>
        }
      />

      {!data ? (
        <ListSkeleton rows={5} />
      ) : rules.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={Repeat}
            title="Nenhuma conta fixa ainda"
            description="Cadastre aluguel, internet e salário uma vez só."
            action={<Button onClick={() => setModal({ rule: null })}>Cadastrar</Button>}
          />
        </div>
      ) : (
        <>
          <StatRow
            items={[
              { label: "Recebe por mês", value: <MoneyText cents={averageOf("income")} />, tone: "income" },
              { label: "Paga por mês", value: <MoneyText cents={averageOf("expense")} /> },
            ]}
            note="Média dos próximos 12 meses."
          />
          {renderGroup("Eu pago", rules.filter((r) => r.type === "expense"))}
          {renderGroup("Eu recebo", rules.filter((r) => r.type === "income"))}
        </>
      )}

      <RecurrenceModal
        isOpen={!!modal}
        onClose={() => setModal(null)}
        recurrenceToEdit={modal?.rule}
        onSuccess={loadData}
        onDelete={() => {
          setToDelete(modal?.rule ?? null);
          setModal(null);
        }}
      />

      <ConfirmModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
        title="Excluir conta fixa?"
        description={`As cobranças pendentes de "${toDelete?.description}" saem do calendário. O que já foi pago continua.`}
        confirmText="Excluir"
      />
    </div>
  );
}

export default function RecorrenciasPage() {
  return (
    <React.Suspense fallback={<ListSkeleton rows={5} />}>
      <RecurrencesContent />
    </React.Suspense>
  );
}
