"use client";

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ChevronDown, Gem, Plus, SlidersHorizontal } from "lucide-react";
import {
  addWeddingFundEntryAction,
  getWeddingDataAction,
  toggleWeddingInstallmentPaidAction,
  type WeddingItemWithInstallments,
  type WeddingSummaryData,
} from "@/actions/casamento";
import { WeddingFundModal } from "@/components/casamento/WeddingFundModal";
import { WeddingItemModal } from "@/components/casamento/WeddingItemModal";
import { WeddingSettingsModal } from "@/components/casamento/WeddingSettingsModal";
import { Button } from "@/components/ui/Button";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList, EntryRow } from "@/components/ui/EntryRow";
import { FundEntrySheet } from "@/components/ui/FundEntrySheet";
import { HeroPanel, StatRow } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { formatDate, formatYearMonth } from "@/utils/format";

const STATUS_LABEL: Record<WeddingItemWithInstallments["status"], string> = {
  quoting: "Orçando",
  closed: "Fechado",
  paid: "Pago",
};

type OpenModal =
  | { kind: "item"; item: WeddingItemWithInstallments | null }
  | { kind: "fund" | "add-fund" | "settings" };

interface Installment {
  id: string;
  title: string;
  dueDate: string;
  amountCents: number;
  isPaid: boolean;
}

/** Parcelas com a posição no contrato ("Parcela 2 de 5") */
function getInstallments(item: WeddingItemWithInstallments): Installment[] {
  const total = item.installments.length;
  return item.installments.map((inst, index) => ({
    id: inst.id,
    title: total > 1 ? `Parcela ${index + 1} de ${total}` : "Pagamento único",
    dueDate: inst.dueDate,
    amountCents: inst.amountCents,
    isPaid: !!inst.paidAt,
  }));
}

function SupplierRow({
  item,
  today,
  onToggle,
  onEdit,
}: {
  item: WeddingItemWithInstallments;
  today: string;
  onToggle: (installment: Installment) => void;
  onEdit: () => void;
}) {
  const progress = item.totalCents > 0 ? (item.paidCents / item.totalCents) * 100 : 0;
  return (
    <details className="group rounded-card border border-border bg-surface overflow-hidden">
      <summary className="px-4 py-3.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden hover:bg-background/60">
        <span className="flex items-center gap-3">
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-medium truncate">{item.name}</span>
            <span className="block text-xs text-muted truncate mt-0.5">
              {[STATUS_LABEL[item.status], item.supplier].filter(Boolean).join(" · ")}
            </span>
          </span>
          <span className="text-sm font-semibold tabular">
            <MoneyText cents={item.totalCents} />
          </span>
          <ChevronDown className="w-4 h-4 text-muted transition-transform group-open:rotate-180" />
        </span>
        {item.status !== "quoting" && (
          <>
            <ProgressBar value={progress} size="sm" color={progress >= 100 ? "income" : "accent"} className="mt-3" />
            <span className="block mt-1.5 text-xs text-muted">
              <MoneyText cents={item.paidCents} /> pagos
            </span>
          </>
        )}
      </summary>
      <div className="border-t border-border">
        {item.installments.length > 0 && (
          <ul className="divide-y divide-border">
            {getInstallments(item).map((inst) => (
              <EntryRow
                key={inst.id}
                title={inst.title}
                subtitle={`${!inst.isPaid && inst.dueDate < today ? "Venceu" : "Vence"} ${formatDate(inst.dueDate)}`}
                amountCents={inst.amountCents}
                kind="expense"
                isPaid={inst.isPaid}
                onToggle={() => onToggle(inst)}
              />
            ))}
          </ul>
        )}
        <div className="p-4 border-t border-border space-y-3 text-sm">
          {item.contact && <p className="break-words">{item.contact}</p>}
          {item.notes && <p className="text-muted break-words">{item.notes}</p>}
          <Button variant="secondary" className="w-full" onClick={onEdit}>
            Editar fornecedor
          </Button>
        </div>
      </div>
    </details>
  );
}

function WeddingContent() {
  const [today] = useState(() => getLocalTodayDateString());
  const [data, setData] = useState<WeddingSummaryData | null>(null);
  const [hasError, setHasError] = useState(false);
  const [modal, setModal] = useState<OpenModal | null>(null);
  const closeModal = () => setModal(null);

  const loadData = useCallback(async () => {
    try {
      const res = await getWeddingDataAction();
      if (!res.success || !res.data) throw new Error(res.error);
      setData(res.data);
      setHasError(false);
    } catch (err: unknown) {
      setHasError(true);
      toast.error(getErrorMessage(err, "Não foi possível carregar o casamento"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadData();
  }, [loadData]);
  useOnDataRefresh(loadData);

  const handleToggle = async (installment: Installment) => {
    const paidAt = installment.isPaid ? null : today;
    // Marca na hora; os totais chegam com a resposta do servidor
    setData((current) =>
      current && {
        ...current,
        items: current.items.map((item) => ({
          ...item,
          installments: item.installments.map((i) => (i.id === installment.id ? { ...i, paidAt } : i)),
        })),
      }
    );
    try {
      const res = await toggleWeddingInstallmentPaidAction(installment.id, !installment.isPaid);
      if (!res.success) throw new Error();
      toast.success(installment.isPaid ? "Parcela voltou a ficar pendente" : "Parcela paga com a reserva");
    } catch {
      toast.error("Não foi possível atualizar. Tente de novo.");
    }
    await loadData();
  };

  if (!data) {
    return (
      <div className="space-y-5">
        <PageHeader title="Casamento" />
        {hasError ? (
          <EmptyState
            icon={Gem}
            title="Não foi possível carregar"
            action={<Button onClick={loadData}>Tentar de novo</Button>}
          />
        ) : (
          <ListSkeleton rows={6} />
        )}
      </div>
    );
  }

  const { settings, items } = data;
  const upcoming = items
    .flatMap((item) => getInstallments(item).map((inst) => ({ ...inst, title: item.name, detail: inst.title })))
    .filter((inst) => !inst.isPaid)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 3);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Casamento"
        actions={
          <Button variant="secondary" onClick={() => setModal({ kind: "settings" })}>
            <SlidersHorizontal className="w-4 h-4" />
            Ajustar
          </Button>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-6 items-start">
        <div className="space-y-5">
          <HeroPanel>
            {settings.weddingDate ? (
              <>
                <p className="text-4xl font-semibold tracking-tight tabular">
                  {data.daysRemaining === 0
                    ? settings.weddingDate === today
                      ? "É hoje"
                      : "Já casados"
                    : `${data.daysRemaining} ${data.daysRemaining === 1 ? "dia" : "dias"}`}
                </p>
                <p className="mt-1 text-sm text-powder">
                  {data.daysRemaining > 0 ? "para " : ""}
                  {formatDate(settings.weddingDate, { day: "numeric", month: "long", year: "numeric" })}
                </p>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setModal({ kind: "settings" })}
                className="min-h-11 text-left text-lg font-semibold underline underline-offset-4 decoration-powder/50"
              >
                Escolher a data do casamento
              </button>
            )}

            <div className="mt-5 flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{data.progressPercentage}% garantido</span>
              <span className="text-powder tabular">
                de <MoneyText cents={data.targetBudgetCents} className="!text-inherit" />
              </span>
            </div>
            <div
              className="mt-2 h-2.5 rounded-full bg-aurora/15 overflow-hidden"
              role="progressbar"
              aria-label="Valor garantido"
              aria-valuenow={data.progressPercentage}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full bg-naples" style={{ width: `${data.progressPercentage}%` }} />
            </div>
            {data.projectedPayoffDate && (
              <p className="mt-3 text-sm text-powder">
                No ritmo dos últimos 3 meses, fica tudo garantido em{" "}
                {formatYearMonth(data.projectedPayoffDate.slice(0, 7)).toLowerCase()}.
              </p>
            )}
          </HeroPanel>

          <StatRow
            items={[
              { label: "Guardado", value: <MoneyText cents={data.reserveCents} />, tone: "income" },
              { label: "Já pago", value: <MoneyText cents={data.paidCents} /> },
              { label: "Falta juntar", value: <MoneyText cents={data.remainingCents} /> },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setModal({ kind: "fund" })}>
              Ver guardado
            </Button>
            <Button onClick={() => setModal({ kind: "add-fund" })}>Guardar dinheiro</Button>
          </div>

          {upcoming.length > 0 && (
            <Section title="Próximas parcelas">
              <EntryList>
                {upcoming.map((inst) => (
                  <EntryRow
                    key={inst.id}
                    title={inst.title}
                    subtitle={`${inst.detail} · ${inst.dueDate < today ? "venceu " : ""}${formatDate(inst.dueDate, { month: "2-digit", year: "2-digit" })}`}
                    amountCents={inst.amountCents}
                    kind="expense"
                    onToggle={() => handleToggle(inst)}
                  />
                ))}
              </EntryList>
            </Section>
          )}
        </div>

        <Section
          title="Fornecedores"
          action={
            items.length > 0 && (
              <Button variant="ghost" onClick={() => setModal({ kind: "item", item: null })}>
                <Plus className="w-4 h-4" />
                Adicionar
              </Button>
            )
          }
        >
          {items.length === 0 ? (
            <div className="rounded-card border border-border bg-surface">
              <EmptyState
                icon={Gem}
                title="Nenhum fornecedor ainda"
                description="Cadastre o buffet, o fotógrafo e o que mais já estiverem orçando."
                action={<Button onClick={() => setModal({ kind: "item", item: null })}>Adicionar fornecedor</Button>}
              />
            </div>
          ) : (
            <div className="space-y-3">
              {data.committedCents > 0 && (
                <p className="text-sm text-muted">
                  Somam <MoneyText cents={data.committedCents} className="font-medium text-foreground" />, contando os que
                  estão em orçamento
                </p>
              )}
              {items.map((item) => (
                <SupplierRow
                  key={item.id}
                  item={item}
                  today={today}
                  onToggle={handleToggle}
                  onEdit={() => setModal({ kind: "item", item })}
                />
              ))}
            </div>
          )}
        </Section>
      </div>

      <WeddingItemModal
        isOpen={modal?.kind === "item"}
        onClose={closeModal}
        itemToEdit={modal?.kind === "item" ? modal.item : null}
        onSuccess={loadData}
      />
      {modal?.kind === "fund" && (
        <WeddingFundModal
          entries={data.fundEntries}
          onClose={closeModal}
          onAdd={() => setModal({ kind: "add-fund" })}
          onSuccess={loadData}
        />
      )}
      {modal?.kind === "add-fund" && (
        <FundEntrySheet
          title="Guardar para o casamento"
          description="O dinheiro continua na poupança. Aqui ele só fica reservado."
          onSave={addWeddingFundEntryAction}
          onClose={closeModal}
          onSuccess={loadData}
        />
      )}
      <WeddingSettingsModal
        isOpen={modal?.kind === "settings"}
        onClose={closeModal}
        currentDate={settings.weddingDate}
        currentBudgetCents={settings.totalBudgetCents}
        onSuccess={loadData}
      />
    </div>
  );
}

export default function CasamentoPage() {
  return (
    <React.Suspense fallback={<ListSkeleton rows={6} />}>
      <WeddingContent />
    </React.Suspense>
  );
}
