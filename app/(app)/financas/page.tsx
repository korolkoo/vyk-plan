"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowLeftRight, Briefcase, ChevronDown, ChevronRight, CreditCard, History, Plus, ReceiptText, Repeat } from "lucide-react";
import { getCategoriesAction } from "@/actions/categorias";
import { getAccountsAction } from "@/actions/contas";
import { getCreditCardsAction } from "@/actions/cartoes";
import { generateForecastsAction } from "@/actions/recorrencias";
import { deleteSalaryRecordAction, getSalaryRecordsAction } from "@/actions/salarios";
import { getTransactionsAction, toggleTransactionStatusAction } from "@/actions/transacoes";
import { ChooseAccountModal } from "@/components/financas/ChooseAccountModal";
import { SalaryRecordModal } from "@/components/financas/SalaryRecordModal";
import { SpendingAnalyticsView } from "@/components/financas/SpendingAnalyticsView";
import { TransactionSheet } from "@/components/financas/TransactionSheet";
import { Button } from "@/components/ui/Button";
import { Chip, ChipRow } from "@/components/ui/Chip";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList, EntryRow } from "@/components/ui/EntryRow";
import { StatRow } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { MonthNav } from "@/components/ui/MonthNav";
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { useQuickAdd } from "@/store/useQuickAdd";
import { shiftMonth } from "@/utils/calendar";
import { addDaysToIsoDate, getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { getCashFlowTotals, getEntryTitle, isCardPurchase, isInvoicePayment } from "@/utils/finance";
import { formatDate, formatYearMonth } from "@/utils/format";
import type {
  BankAccountWithBalance,
  Category,
  CreditCardWithDetails,
  SalaryRecord,
  Transaction,
} from "@/types/types";

type Tab = "extrato" | "relatorios";
type Filter = "all" | "pending" | "paid";

interface FinanceData {
  month: string;
  transactions: Transaction[];
  categories: Category[];
  accounts: BankAccountWithBalance[];
  cards: CreditCardWithDetails[];
  salaries: SalaryRecord[];
}

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Tudo" },
  { value: "pending", label: "Pendentes" },
  { value: "paid", label: "Pagos" },
];

function FinancasContent() {
  const openQuickAdd = useQuickAdd((s) => s.open);
  const [today] = useState(() => getLocalTodayDateString());
  const currentMonth = today.slice(0, 7);

  const [month, setMonth] = useState(currentMonth);
  const [tab, setTab] = useState<Tab>("extrato");
  const [filter, setFilter] = useState<Filter>("all");
  const [data, setData] = useState<FinanceData | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [withoutAccount, setWithoutAccount] = useState<Transaction | null>(null);
  const [salaryModal, setSalaryModal] = useState<{ record: SalaryRecord | null } | null>(null);
  const [salaryToDelete, setSalaryToDelete] = useState<SalaryRecord | null>(null);

  const requestRef = useRef(0);
  const loadData = useCallback(async () => {
    const request = ++requestRef.current;
    try {
      // As contas fixas do mês precisam existir antes de buscar a lista
      await generateForecastsAction(month).catch(console.error);
      const [transactions, categories, accounts, cards, salaries] = await Promise.all([
        getTransactionsAction({ month }),
        getCategoriesAction(),
        getAccountsAction(),
        getCreditCardsAction(),
        getSalaryRecordsAction(),
      ]);
      if (request !== requestRef.current) return;
      setData({ month, transactions, categories, accounts, cards, salaries });
    } catch (err: unknown) {
      if (request !== requestRef.current) return;
      setData((current) => ({
        categories: [],
        accounts: [],
        cards: [],
        salaries: [],
        ...current,
        month,
        transactions: [],
      }));
      toast.error(getErrorMessage(err, "Não foi possível carregar os lançamentos"));
    }
  }, [month]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadData();
  }, [loadData]);
  useOnDataRefresh(loadData);

  const isLoading = data?.month !== month;
  const transactions = useMemo(() => (isLoading ? [] : data?.transactions ?? []), [data, isLoading]);
  const { incomePaidCents, expensePaidCents } = getCashFlowTotals(transactions);
  const balanceCents = incomePaidCents - expensePaidCents;

  // Pendentes: o que vence antes aparece primeiro. Nos outros, o mais recente
  const days = useMemo(() => {
    const visible = transactions
      .filter((tx) => filter === "all" || tx.status === filter)
      .sort((a, b) => (filter === "pending" ? 1 : -1) * a.date.localeCompare(b.date));
    const groups = new Map<string, Transaction[]>();
    for (const tx of visible) groups.set(tx.date, [...(groups.get(tx.date) ?? []), tx]);
    return [...groups];
  }, [transactions, filter]);

  const dayLabel = (isoDate: string) => {
    if (isoDate === today) return "Hoje";
    if (isoDate === addDaysToIsoDate(today, -1)) return "Ontem";
    if (isoDate === addDaysToIsoDate(today, 1)) return "Amanhã";
    const text = formatDate(isoDate, { weekday: "long", day: "numeric", month: undefined, year: undefined });
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  const describe = (tx: Transaction) => {
    const account = data?.accounts.find((a) => a.id === tx.bankAccountId)?.name;
    if (tx.type === "transfer") {
      const destination = data?.accounts.find((a) => a.id === tx.transferToAccountId)?.name;
      const route = [account, destination].filter(Boolean).join(" para ") || "Transferência";
      return tx.status === "pending" ? `Pendente · ${route}` : route;
    }
    const isLate = tx.status === "pending" && tx.date < today;
    return [
      isLate ? "Atrasado" : tx.isForecast && "Previsto",
      isInvoicePayment(tx)
        ? "Pagamento de fatura"
        : (data?.categories.find((c) => c.id === tx.categoryId)?.name ?? "Sem categoria"),
      data?.cards.find((c) => c.id === tx.creditCardId)?.name ?? account,
      tx.installmentNumber && `parcela ${tx.installmentNumber} de ${tx.installmentTotal}`,
    ]
      .filter(Boolean)
      .join(" · ");
  };

  const setStatus = (id: string, status: Transaction["status"]) =>
    setData((current) =>
      current && {
        ...current,
        transactions: current.transactions.map((tx) => (tx.id === id ? { ...tx, status } : tx)),
      }
    );

  const handleToggle = async (tx: Transaction) => {
    const nextStatus = tx.status === "paid" ? "pending" : "paid";
    setStatus(tx.id, nextStatus);
    try {
      const { needsAccount } = await toggleTransactionStatusAction(tx.id);
      if (needsAccount) {
        setStatus(tx.id, tx.status);
        setWithoutAccount(tx);
        return;
      }
      const doneText = { income: "recebido", expense: "pago", transfer: "feita" }[tx.type];
      toast.success(`${tx.description}: ${nextStatus === "paid" ? doneText : "voltou a ficar pendente"}`);
      await loadData();
    } catch (err: unknown) {
      setStatus(tx.id, tx.status);
      toast.error(getErrorMessage(err, "Não foi possível atualizar. Tente de novo."));
    }
  };

  const handleDeleteSalary = async () => {
    if (!salaryToDelete) return;
    try {
      await deleteSalaryRecordAction(salaryToDelete.id);
      toast.success("Cargo excluído");
      await loadData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível excluir. Tente de novo."));
    }
  };

  const salaries = data?.salaries ?? [];
  const currentSalary = salaries.find((r) => r.endDate === null) ?? salaries[salaries.length - 1];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Finanças"
        description={formatYearMonth(month)}
        actions={
          <MonthNav
            onPrev={() => setMonth(shiftMonth(month, -1))}
            onNext={() => setMonth(shiftMonth(month, 1))}
            onToday={month !== currentMonth ? () => setMonth(currentMonth) : undefined}
          />
        }
      />

      <Segmented<Tab>
        label="Visão"
        options={[
          { value: "extrato", label: "Lançamentos" },
          { value: "relatorios", label: "Relatórios" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "relatorios" ? (
        <SpendingAnalyticsView month={month} />
      ) : (
        <div className="space-y-5">
          <StatRow
            items={[
              { label: "Recebido", value: <MoneyText cents={incomePaidCents} />, tone: "income" },
              { label: "Pago", value: <MoneyText cents={expensePaidCents} /> },
              {
                label: balanceCents >= 0 ? "Sobrou" : "Passou",
                value: <MoneyText cents={Math.abs(balanceCents)} />,
                tone: balanceCents >= 0 ? "income" : "expense",
              },
            ]}
          />

          <nav
            aria-label="Mais em Finanças"
            className="rounded-card border border-border bg-surface divide-y divide-border overflow-hidden"
          >
            {[
              { href: "/financas/historico", label: "Histórico completo", icon: History },
              { href: "/financas/recorrencias", label: "Contas fixas e salário", icon: Repeat },
            ].map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-3 min-h-13 px-4 hover:bg-background/60 transition-colors"
              >
                <Icon className="w-5 h-5 text-muted shrink-0" />
                <span className="flex-1 text-sm font-medium">{label}</span>
                <ChevronRight className="w-4 h-4 text-muted" />
              </Link>
            ))}
          </nav>

          <ChipRow label="Filtrar lançamentos">
            {FILTERS.map((f) => (
              <Chip key={f.value} selected={filter === f.value} onClick={() => setFilter(f.value)}>
                {f.label}
              </Chip>
            ))}
          </ChipRow>

          {isLoading ? (
            <ListSkeleton rows={6} />
          ) : days.length === 0 ? (
            <div className="rounded-card border border-border bg-surface">
              <EmptyState
                icon={ReceiptText}
                title={filter === "pending" ? "Nada pendente neste mês" : "Nenhum lançamento neste mês"}
                action={
                  filter !== "pending" && <Button onClick={() => openQuickAdd()}>Fazer um lançamento</Button>
                }
              />
            </div>
          ) : (
            <div className="space-y-4">
              {days.map(([isoDate, items]) => (
                <section key={isoDate} className="space-y-1.5">
                  <h2 className="text-sm text-muted">{dayLabel(isoDate)}</h2>
                  <EntryList>
                    {items.map((tx) => (
                      <EntryRow
                        key={tx.id}
                        title={getEntryTitle(tx)}
                        subtitle={describe(tx)}
                        amountCents={tx.amountCents}
                        kind={tx.type}
                        isPaid={tx.status === "paid"}
                        icon={tx.type === "transfer" ? ArrowLeftRight : CreditCard}
                        onToggle={
                          isCardPurchase(tx) ? undefined : () => handleToggle(tx)
                        }
                        onOpen={() => setEditing(tx)}
                      />
                    ))}
                  </EntryList>
                </section>
              ))}
            </div>
          )}

          <details className="group rounded-card border border-border bg-surface">
            <summary className="flex items-center gap-3 min-h-14 px-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <Briefcase className="w-5 h-5 text-muted shrink-0" />
              <span className="flex-1 text-sm font-medium">Histórico do salário</span>
              {currentSalary && (
                <span className="text-sm text-muted tabular">
                  <MoneyText cents={currentSalary.amountCents} />
                </span>
              )}
              <ChevronDown className="w-4 h-4 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-border">
              <ul className="divide-y divide-border">
                {salaries.map((record) => (
                  <li key={record.id} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => setSalaryModal({ record })}
                      className="flex-1 min-w-0 min-h-16 flex items-center gap-3 px-4 py-2 text-left hover:bg-background/60"
                    >
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium truncate">{record.title}</span>
                        <span className="block text-xs text-muted truncate mt-0.5">
                          {record.company}, {record.startDate.slice(0, 4)}{" "}
                          {record.endDate ? `a ${record.endDate.slice(0, 4)}` : "até hoje"}
                        </span>
                      </span>
                      <span className="text-sm font-semibold tabular">
                        <MoneyText cents={record.amountCents} />
                      </span>
                    </button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mr-2 min-h-11 text-muted"
                      onClick={() => setSalaryToDelete(record)}
                      aria-label={`Excluir ${record.title}`}
                    >
                      Excluir
                    </Button>
                  </li>
                ))}
              </ul>
              <div className="p-3">
                <Button variant="secondary" className="w-full" onClick={() => setSalaryModal({ record: null })}>
                  <Plus className="w-4 h-4" />
                  Adicionar cargo
                </Button>
              </div>
            </div>
          </details>
        </div>
      )}

      {editing && (
        <TransactionSheet
          transaction={{ ...editing, isRecurring: !!editing.recurrenceId }}
          categories={data?.categories ?? []}
          onClose={() => setEditing(null)}
          onSuccess={loadData}
        />
      )}

      {withoutAccount && (
        <ChooseAccountModal
          transaction={withoutAccount}
          onClose={() => setWithoutAccount(null)}
          onSuccess={loadData}
        />
      )}

      <SalaryRecordModal
        isOpen={!!salaryModal}
        onClose={() => setSalaryModal(null)}
        onSuccess={loadData}
        recordToEdit={salaryModal?.record ?? null}
      />

      <ConfirmModal
        isOpen={!!salaryToDelete}
        onClose={() => setSalaryToDelete(null)}
        onConfirm={handleDeleteSalary}
        title="Excluir cargo?"
        description={`"${salaryToDelete?.title}" sai do seu histórico e não dá para desfazer.`}
        confirmText="Excluir"
      />
    </div>
  );
}

export default function FinancasPage() {
  return (
    <React.Suspense fallback={<ListSkeleton rows={6} />}>
      <FinancasContent />
    </React.Suspense>
  );
}
