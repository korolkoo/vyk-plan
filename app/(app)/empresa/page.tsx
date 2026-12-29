"use client";

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { PiggyBank, Plus, Rocket, SlidersHorizontal, Trash2 } from "lucide-react";
import {
  addCompanyFundEntryAction,
  deleteCompanyCostAction,
  getCompanyDataAction,
  toggleCompanyCostStatusAction,
  type CompanySummaryData,
} from "@/actions/empresa";
import { COST_CATEGORIES, CompanyCostModal, type CompanyCost } from "@/components/empresa/CompanyCostModal";
import { CompanySettingsModal } from "@/components/empresa/CompanySettingsModal";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList, EntryRow } from "@/components/ui/EntryRow";
import { FundEntrySheet } from "@/components/ui/FundEntrySheet";
import { HeroPanel, StatRow } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { getErrorMessage } from "@/utils/errors";
import { calculatePercentage, formatDate } from "@/utils/format";

type OpenModal = "fund" | "cost" | "settings";

function CompanyContent() {
  const [data, setData] = useState<CompanySummaryData | null>(null);
  const [hasError, setHasError] = useState(false);
  const [modal, setModal] = useState<OpenModal | null>(null);
  const [costToDelete, setCostToDelete] = useState<CompanyCost | null>(null);
  const closeModal = () => setModal(null);

  const loadData = useCallback(async () => {
    try {
      const res = await getCompanyDataAction();
      if (!res.success || !res.data) throw new Error(res.error);
      setData(res.data);
      setHasError(false);
    } catch (err: unknown) {
      setHasError(true);
      toast.error(getErrorMessage(err, "Não foi possível carregar a empresa"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadData();
  }, [loadData]);
  useOnDataRefresh(loadData);

  const handleToggle = async (cost: CompanyCost) => {
    const status = cost.status === "paid" ? "planned" : "paid";
    setData((current) =>
      current && {
        ...current,
        costItems: current.costItems.map((c) => (c.id === cost.id ? { ...c, status } : c)),
      }
    );
    try {
      const res = await toggleCompanyCostStatusAction(cost.id, status);
      if (!res.success) throw new Error();
      toast.success(`${cost.name}: ${status === "paid" ? "pago" : "voltou a ficar previsto"}`);
    } catch {
      toast.error("Não foi possível atualizar. Tente de novo.");
    }
    await loadData();
  };

  const handleDelete = async () => {
    if (!costToDelete) return;
    try {
      const res = await deleteCompanyCostAction(costToDelete.id);
      if (!res.success) throw new Error();
      toast.success("Custo excluído");
      await loadData();
    } catch {
      toast.error("Não foi possível excluir. Tente de novo.");
    }
  };

  if (!data) {
    return (
      <div className="space-y-5">
        <PageHeader title="Empresa vyk" />
        {hasError ? (
          <EmptyState
            icon={Rocket}
            title="Não foi possível carregar"
            action={<Button onClick={loadData}>Tentar de novo</Button>}
          />
        ) : (
          <ListSkeleton rows={6} />
        )}
      </div>
    );
  }

  const { settings, reserveCents, costItems, fundEntries } = data;
  const progress = calculatePercentage(reserveCents, settings.targetCapitalCents);
  const missingCents = settings.targetCapitalCents - reserveCents;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Empresa vyk"
        actions={
          <Button variant="secondary" onClick={() => setModal("settings")}>
            <SlidersHorizontal className="w-4 h-4" />
            Ajustar
          </Button>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-5">
          <HeroPanel>
            <p className="text-sm text-powder">Guardado para começar</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight tabular">
              <MoneyText cents={reserveCents} className="!text-inherit" />
            </p>
            <div
              className="mt-4 h-2.5 rounded-full bg-aurora/15 overflow-hidden"
              role="progressbar"
              aria-label="Valor guardado"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full bg-naples" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-sm text-powder">
              {progress}% de <MoneyText cents={settings.targetCapitalCents} className="!text-inherit" />
              {missingCents > 0 && (
                <>
                  , faltam <MoneyText cents={missingCents} className="!text-inherit" />
                </>
              )}
            </p>
            {settings.targetLaunchDate && data.daysRemaining > 0 && (
              <p className="mt-3 text-sm">
                Faltam {data.daysRemaining} dias para{" "}
                {formatDate(settings.targetLaunchDate, { day: "numeric", month: "long", year: "numeric" })}
              </p>
            )}
            <Button size="lg" className="w-full mt-4" onClick={() => setModal("fund")}>
              Guardar dinheiro
            </Button>
          </HeroPanel>

          <Section title="Valores guardados">
            {fundEntries.length === 0 ? (
              <div className="rounded-card border border-border bg-surface">
                <EmptyState icon={PiggyBank} title="Nada guardado ainda" />
              </div>
            ) : (
              <EntryList>
                {fundEntries.map((entry) => (
                  <EntryRow
                    key={entry.id}
                    title={entry.note || "Guardado"}
                    subtitle={formatDate(entry.date)}
                    amountCents={entry.amountCents}
                    kind="income"
                    icon={PiggyBank}
                  />
                ))}
              </EntryList>
            )}
          </Section>
        </div>

        <Section
          title="Custos para abrir"
          action={
            costItems.length > 0 && (
              <Button variant="ghost" onClick={() => setModal("cost")}>
                <Plus className="w-4 h-4" />
                Adicionar
              </Button>
            )
          }
        >
          {costItems.length === 0 ? (
            <div className="rounded-card border border-border bg-surface">
              <EmptyState
                icon={Rocket}
                title="Nenhum custo ainda"
                description="Liste o que vão precisar: registro, domínio, equipamentos."
                action={<Button onClick={() => setModal("cost")}>Adicionar custo</Button>}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <StatRow
                items={[
                  { label: "Total previsto", value: <MoneyText cents={data.totalCostsCents} /> },
                  { label: "Já pago", value: <MoneyText cents={data.paidCostsCents} /> },
                ]}
              />
              <EntryList>
                {costItems.map((cost) => (
                  <li key={cost.id} className="flex items-center">
                    <ul className="flex-1 min-w-0">
                      <EntryRow
                        title={cost.name}
                        subtitle={[COST_CATEGORIES[cost.category], cost.notes].filter(Boolean).join(" · ")}
                        amountCents={cost.amountCents}
                        kind="expense"
                        isPaid={cost.status === "paid"}
                        onToggle={() => handleToggle(cost)}
                      />
                    </ul>
                    <button
                      type="button"
                      onClick={() => setCostToDelete(cost)}
                      aria-label={`Excluir ${cost.name}`}
                      className="-ml-2 mr-1.5 w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-expense"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </EntryList>
            </div>
          )}
        </Section>
      </div>

      {modal === "fund" && (
        <FundEntrySheet
          title="Guardar para a empresa"
          onSave={addCompanyFundEntryAction}
          onClose={closeModal}
          onSuccess={loadData}
        />
      )}
      {modal === "cost" && <CompanyCostModal onClose={closeModal} onSuccess={loadData} />}
      {modal === "settings" && (
        <CompanySettingsModal currentSettings={settings} onClose={closeModal} onSuccess={loadData} />
      )}
      <ConfirmModal
        isOpen={!!costToDelete}
        onClose={() => setCostToDelete(null)}
        onConfirm={handleDelete}
        title="Excluir custo?"
        description={`"${costToDelete?.name}" sai da lista de vocês dois. Não dá para desfazer.`}
        confirmText="Excluir"
      />
    </div>
  );
}

export default function EmpresaPage() {
  return (
    <React.Suspense fallback={<ListSkeleton rows={6} />}>
      <CompanyContent />
    </React.Suspense>
  );
}
