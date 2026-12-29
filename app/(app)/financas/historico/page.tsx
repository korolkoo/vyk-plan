"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowLeftRight, ArrowUpRight, ArrowDownLeft, CreditCard, Search, SlidersHorizontal, X } from "lucide-react";
import { getHistoryAction } from "@/actions/historico";
import { HistoryDetailSheet } from "@/components/financas/HistoryDetailSheet";
import { HistoryFiltersSheet, PERIODS } from "@/components/financas/HistoryFiltersSheet";
import { TransactionSheet } from "@/components/financas/TransactionSheet";
import { Button } from "@/components/ui/Button";
import { Chip, ChipRow } from "@/components/ui/Chip";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList, EntryRow } from "@/components/ui/EntryRow";
import { StatRow, type StatItem } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { PageHeader } from "@/components/ui/PageHeader";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { getEntryTitle, isCardPurchase, isInvoicePayment, sumCents } from "@/utils/finance";
import { formatDate } from "@/utils/format";
import {
  DEFAULT_FILTERS,
  filterHistory,
  getDailyBalances,
  getDirection,
  getHistoryTotals,
  getOrigin,
  type HistoryFilters,
  type HistoryKind,
} from "@/utils/history";
import type { HistoryData, HistoryEntry } from "@/types/types";

const PAGE_SIZE = 80;

const KINDS: { value: HistoryKind; label: string }[] = [
  { value: "all", label: "Tudo" },
  { value: "income", label: "Entradas" },
  { value: "expense", label: "Saídas" },
  { value: "transfer", label: "Entre contas" },
];

function dayLabel(isoDate: string, today: string): string {
  const text = formatDate(isoDate, {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: isoDate.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function HistoryContent() {
  const accountParam = useSearchParams().get("conta");
  const [today] = useState(() => getLocalTodayDateString());
  const [data, setData] = useState<HistoryData | null>(null);
  const [filters, setFilters] = useState<HistoryFilters>({
    ...DEFAULT_FILTERS,
    origin: accountParam ? `account:${accountParam}` : "",
  });
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isFiltering, setIsFiltering] = useState(false);
  const [opened, setOpened] = useState<HistoryEntry | null>(null);
  const [editing, setEditing] = useState<HistoryEntry | null>(null);

  const loadData = useCallback(async () => {
    try {
      setData(await getHistoryAction());
    } catch (err: unknown) {
      setData((current) => current ?? { entries: [], accounts: [], cards: [], categories: [] });
      toast.error(getErrorMessage(err, "Não foi possível carregar o histórico"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadData();
  }, [loadData]);
  useOnDataRefresh(loadData);

  const updateFilters = (changes: Partial<HistoryFilters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    setVisibleCount(PAGE_SIZE);
  };

  const { accountId, cardId } = getOrigin(filters.origin);
  const account = data?.accounts.find((a) => a.id === accountId);
  const card = data?.cards.find((c) => c.id === cardId);
  const category = data?.categories.find((c) => c.id === filters.categoryId);

  const describe = useCallback(
    (entry: HistoryEntry) => {
      const accountName = (id: string | null) => data?.accounts.find((a) => a.id === id)?.name;
      if (entry.type === "transfer") {
        return `De ${accountName(entry.bankAccountId) ?? "conta excluída"} para ${
          accountName(entry.transferToAccountId) ?? "conta excluída"
        }`;
      }
      return [
        isInvoicePayment(entry)
          ? "Pagamento de fatura"
          : (data?.categories.find((c) => c.id === entry.categoryId)?.name ?? "Sem categoria"),
        data?.cards.find((c) => c.id === entry.creditCardId)?.name ?? accountName(entry.bankAccountId),
        entry.installmentNumber && `parcela ${entry.installmentNumber} de ${entry.installmentTotal}`,
      ]
        .filter(Boolean)
        .join(" · ");
    },
    [data]
  );

  const results = useMemo(
    () => filterHistory(data?.entries ?? [], filters, today, (e) => `${e.description} ${describe(e)}`),
    [data, filters, today, describe]
  );
  const balances = useMemo(
    () => (account && data ? getDailyBalances(account, data.entries) : null),
    [account, data]
  );

  const days = useMemo(() => {
    const groups = new Map<string, HistoryEntry[]>();
    for (const entry of results.slice(0, visibleCount)) {
      groups.set(entry.date, [...(groups.get(entry.date) ?? []), entry]);
    }
    return [...groups];
  }, [results, visibleCount]);

  const totals = getHistoryTotals(results, accountId);
  const stats: StatItem[] = cardId
    ? [{ label: "Compras no período", value: <MoneyText cents={sumCents(results)} /> }]
    : [
        { label: "Entrou", value: <MoneyText cents={totals.incomeCents} />, tone: "income" },
        { label: "Saiu", value: <MoneyText cents={totals.expenseCents} /> },
        account
          ? { label: "Saldo hoje", value: <MoneyText cents={account.currentBalanceCents} /> }
          : { label: "Entre contas", value: <MoneyText cents={totals.transferCents} /> },
      ];

  // Cada filtro aplicado vira uma etiqueta que sai com um toque
  const activeFilters: { label: string; clear: Partial<HistoryFilters> }[] = [];
  if (account || card) activeFilters.push({ label: (account ?? card)!.name, clear: { origin: "" } });
  if (category) activeFilters.push({ label: category.name, clear: { categoryId: "" } });
  if (filters.status !== "all") {
    activeFilters.push({ label: filters.status === "paid" ? "Pagas" : "Pendentes", clear: { status: "all" } });
  }

  const shortDate = (isoDate: string) => formatDate(isoDate, { day: "2-digit", month: "2-digit", year: "2-digit" });
  const periodText =
    filters.period === "custom"
      ? [filters.from && `de ${shortDate(filters.from)}`, filters.to && `até ${shortDate(filters.to)}`]
          .filter(Boolean)
          .join(" ") || "Todas as datas"
      : filters.period === "30d" || filters.period === "90d"
        ? `Últimos ${PERIODS.find((p) => p.value === filters.period)?.label}`
        : PERIODS.find((p) => p.value === filters.period)?.label;

  const getIcon = (entry: HistoryEntry) => {
    if (entry.type === "transfer") return ArrowLeftRight;
    if (isCardPurchase(entry)) return CreditCard;
    return entry.type === "income" ? ArrowDownLeft : ArrowUpRight;
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <PageHeader
        title="Histórico"
        backHref={accountParam ? "/contas" : "/financas"}
        backLabel={accountParam ? "Contas" : "Finanças"}
      />

      <div className="flex gap-2">
        <label className="flex-1 min-w-0 flex items-center gap-2 min-h-11 px-3 rounded-xl border border-border bg-surface focus-within:border-ring">
          <Search className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar no histórico"
            placeholder="Buscar por nome, categoria ou conta"
            value={filters.search}
            onChange={(e) => updateFilters({ search: e.target.value })}
            className="w-full min-w-0 bg-transparent text-sm placeholder:text-muted/70 outline-none"
          />
        </label>
        <Button variant="secondary" onClick={() => setIsFiltering(true)} disabled={!data}>
          <SlidersHorizontal className="w-4 h-4" />
          Filtros
        </Button>
      </div>

      <ChipRow label="Tipo de movimentação">
        {KINDS.map((k) => (
          <Chip key={k.value} selected={filters.kind === k.value} onClick={() => updateFilters({ kind: k.value })}>
            {k.label}
          </Chip>
        ))}
      </ChipRow>

      {!data ? (
        <ListSkeleton rows={7} />
      ) : (
        <>
          <StatRow items={stats} />

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span>
              {periodText}
              {filters.status === "pending" && filters.period !== "custom" && " e próximos"}, {results.length} {results.length === 1 ? "movimentação" : "movimentações"}
            </span>
            {activeFilters.map((filter) => (
              <button
                key={filter.label}
                type="button"
                onClick={() => updateFilters(filter.clear)}
                aria-label={`Tirar filtro ${filter.label}`}
                className="min-h-11 inline-flex items-center gap-1.5 text-foreground font-medium"
              >
                {filter.label}
                <X className="w-3.5 h-3.5 text-muted" />
              </button>
            ))}
          </div>

          {results.length === 0 ? (
            <div className="rounded-card border border-border bg-surface">
              <EmptyState
                icon={Search}
                title="Nada encontrado"
                description="Tente outro período ou tire algum filtro."
                action={
                  <Button variant="secondary" onClick={() => updateFilters({ ...DEFAULT_FILTERS, period: "all" })}>
                    Ver tudo
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="space-y-4">
              {days.map(([isoDate, entries]) => (
                <section key={isoDate} className="space-y-1.5">
                  <div className="flex justify-between gap-3 text-sm text-muted">
                    <h2>{dayLabel(isoDate, today)}</h2>
                    {balances?.has(isoDate) && (
                      <span className="tabular">
                        saldo <MoneyText cents={balances.get(isoDate) ?? 0} />
                      </span>
                    )}
                  </div>
                  <EntryList>
                    {entries.map((entry) => (
                      <EntryRow
                        key={entry.id}
                        title={getEntryTitle(entry)}
                        subtitle={`${entry.status === "pending" ? "Pendente · " : ""}${describe(entry)}`}
                        amountCents={entry.amountCents}
                        kind={accountId ? getDirection(entry, accountId) : entry.type}
                        icon={getIcon(entry)}
                        onOpen={() => setOpened(entry)}
                      />
                    ))}
                  </EntryList>
                </section>
              ))}
              {results.length > visibleCount && (
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                >
                  Mostrar mais
                </Button>
              )}
            </div>
          )}
        </>
      )}

      {isFiltering && data && (
        <HistoryFiltersSheet
          filters={filters}
          data={data}
          onApply={updateFilters}
          onClose={() => setIsFiltering(false)}
        />
      )}
      {opened && data && (
        <HistoryDetailSheet
          entry={opened}
          data={data}
          onClose={() => setOpened(null)}
          onEdit={() => {
            setEditing(opened);
            setOpened(null);
          }}
        />
      )}
      {editing && (
        <TransactionSheet
          transaction={{ ...editing, isRecurring: !!editing.recurrenceId }}
          categories={data?.categories ?? []}
          onClose={() => setEditing(null)}
          onSuccess={loadData}
        />
      )}
    </div>
  );
}

export default function HistoricoPage() {
  return (
    <React.Suspense fallback={<ListSkeleton rows={7} />}>
      <HistoryContent />
    </React.Suspense>
  );
}
