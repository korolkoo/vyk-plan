"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ArrowLeftRight, CreditCard, ChevronDown, ReceiptText } from "lucide-react";
import { getDashboardDataAction, type DashboardData } from "@/actions/dashboard";
import { PendingReviewBanner } from "@/components/financas/PendingReviewBanner";
import { PrivacyToggle } from "@/components/layout/PrivacyToggle";
import { Button } from "@/components/ui/Button";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList, EntryRow } from "@/components/ui/EntryRow";
import { HeroPanel, StatRow } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { PageHeader, Section, SectionLink } from "@/components/ui/PageHeader";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { useQuickAdd } from "@/store/useQuickAdd";
import { getErrorMessage } from "@/utils/errors";
import { getEntryTitle } from "@/utils/finance";
import { formatDate } from "@/utils/format";
import type { Transaction } from "@/types/types";

function DashboardSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Carregando">
      <div className="h-11 w-40 rounded-lg bg-surface animate-pulse" />
      <div className="h-44 rounded-card bg-surface animate-pulse" />
      <ListSkeleton rows={5} />
    </div>
  );
}

function AvailabilityHero({ availability }: { availability: DashboardData["availability"] }) {
  const deductions = [
    {
      label: "Guardado em metas",
      cents: availability.goalsReserveCents,
      percentage: availability.goalsPercentage,
      color: "bg-powder",
      details: availability.goalsList.map((g) => ({ name: g.name, cents: g.currentCents, href: "/metas" })),
    },
    {
      label: "Sua parte do casamento",
      cents: availability.weddingReserveCents,
      percentage: availability.weddingPercentage,
      color: "bg-naples",
      details: [],
    },
    {
      label: "Faturas e contas a pagar",
      cents: availability.openInvoicesCents + availability.pendingExpensesCents,
      percentage: availability.obligationsPercentage,
      color: "bg-[#f2918b]",
      details: [
        ...availability.cardsInvoicesList.map((c) => ({
          name: c.name,
          cents: c.openInvoiceCents,
          href: `/cartoes/${c.id}`,
        })),
        { name: "Contas pendentes", cents: availability.pendingExpensesCents, href: "/financas" },
      ],
    },
  ].filter((item) => item.cents > 0);

  return (
    <HeroPanel>
      <p className="text-sm text-powder">Livre para gastar</p>
      <p className="mt-1 text-4xl font-semibold tracking-tight tabular">
        <MoneyText cents={availability.availableFreeCents} className="!text-inherit" />
      </p>

      {availability.totalBalanceCents > 0 && (
        <div className="mt-4 h-2 flex gap-0.5 rounded-full overflow-hidden bg-aurora/15" aria-hidden="true">
          <span className="bg-aurora" style={{ width: `${availability.freePercentage}%` }} />
          {deductions.map((item) => (
            <span key={item.label} className={item.color} style={{ width: `${item.percentage}%` }} />
          ))}
        </div>
      )}

      <details className="group mt-2">
        <summary className="min-h-11 -mb-2 flex items-center justify-between text-sm text-powder cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          Como chegamos nesse valor
          <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
        </summary>
        <dl className="mt-2 pt-3 border-t border-aurora/15 space-y-2.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt>Saldo nas contas</dt>
            <dd className="font-medium tabular">
              <MoneyText cents={availability.totalBalanceCents} className="!text-inherit" />
            </dd>
          </div>
          {deductions.map((item) => (
            <div key={item.label}>
              <dt className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${item.color}`} aria-hidden="true" />
                <span className="flex-1">
                  {item.label} <span className="text-powder">({item.percentage}%)</span>
                </span>
                <span className="tabular">
                  <MoneyText cents={item.cents} prefix="- " className="!text-inherit" />
                </span>
              </dt>
              {item.details
                .filter((detail) => detail.cents > 0)
                .map((detail) => (
                  <dd key={`${detail.href}-${detail.name}`} className="pl-4">
                    <Link
                      href={detail.href}
                      className="min-h-9 flex items-center justify-between gap-3 text-powder hover:text-aurora"
                    >
                      <span className="truncate">{detail.name}</span>
                      <span className="tabular">
                        <MoneyText cents={detail.cents} className="!text-inherit" />
                      </span>
                    </Link>
                  </dd>
                ))}
            </div>
          ))}
        </dl>
      </details>
    </HeroPanel>
  );
}

function DashboardContent() {
  const openQuickAdd = useQuickAdd((s) => s.open);
  const [data, setData] = useState<DashboardData | null>(null);
  const [hasError, setHasError] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setData(await getDashboardDataAction());
      setHasError(false);
    } catch (err: unknown) {
      setHasError(true);
      toast.error(getErrorMessage(err, "Não foi possível carregar o início"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadData();
  }, [loadData]);
  useOnDataRefresh(loadData);

  if (!data) {
    return hasError ? (
      <EmptyState
        icon={ReceiptText}
        title="Não foi possível carregar"
        action={<Button onClick={loadData}>Tentar de novo</Button>}
      />
    ) : (
      <DashboardSkeleton />
    );
  }

  const { user, monthLabel, metrics, availability, wedding, cards, accounts, recentTransactions } = data;
  const accountName = (id: string | null) => accounts.find((a) => a.id === id)?.name;
  const cardName = (id: string | null) => cards.find((c) => c.id === id)?.name;

  const describe = (tx: Transaction) => {
    const origin =
      tx.type === "transfer"
        ? [accountName(tx.bankAccountId), accountName(tx.transferToAccountId)].filter(Boolean).join(" para ")
        : cardName(tx.creditCardId) ?? accountName(tx.bankAccountId);
    return [
      formatDate(tx.date, { day: "numeric", month: "short", year: undefined }),
      origin,
      tx.status === "pending" && !tx.creditCardId && "pendente",
    ]
      .filter(Boolean)
      .join(" · ");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Olá, ${user.name.split(" ")[0]}`}
        actions={
          <span className="lg:hidden">
            <PrivacyToggle />
          </span>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6 items-start">
        <div className="space-y-6">
          <AvailabilityHero availability={availability} />

          <PendingReviewBanner onUpdated={loadData} />

          <Section title={monthLabel} action={<SectionLink href="/financas">Ver tudo</SectionLink>}>
            <StatRow
              items={[
                { label: "Recebido", value: <MoneyText cents={metrics.incomePaidCents} />, tone: "income" },
                { label: "Pago", value: <MoneyText cents={metrics.expensePaidCents} /> },
                { label: "Falta pagar", value: <MoneyText cents={metrics.expensePendingCents} />, tone: "expense" },
              ]}
              note={
                metrics.expensePendingCents > metrics.billsPendingCents
                  ? "Falta pagar já conta as faturas dos cartões."
                  : undefined
              }
            />
          </Section>

          <Section title="Últimos lançamentos" action={<SectionLink href="/financas/historico">Histórico</SectionLink>}>
            {recentTransactions.length === 0 ? (
              <div className="rounded-card border border-border bg-surface">
                <EmptyState
                  icon={ReceiptText}
                  title="Nenhum lançamento ainda"
                  action={<Button onClick={() => openQuickAdd()}>Fazer o primeiro</Button>}
                />
              </div>
            ) : (
              <EntryList>
                {recentTransactions.map((tx) => (
                  <EntryRow
                    key={tx.id}
                    title={getEntryTitle(tx)}
                    subtitle={describe(tx)}
                    amountCents={tx.amountCents}
                    kind={tx.type}
                    icon={tx.type === "transfer" ? ArrowLeftRight : tx.creditCardId ? CreditCard : ReceiptText}
                  />
                ))}
              </EntryList>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          {cards.length > 0 && (
            <Section title="Faturas" action={<SectionLink href="/cartoes">Cartões</SectionLink>}>
              <ul className="rounded-card border border-border bg-surface divide-y divide-border overflow-hidden">
                {cards.map((card) => (
                  <li key={card.id}>
                    <Link
                      href={`/cartoes/${card.id}`}
                      className="flex items-center gap-3 min-h-16 px-4 py-2 hover:bg-background/60 transition-colors"
                    >
                      <span className="w-1 h-9 rounded-full shrink-0" style={{ backgroundColor: card.color }} />
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-medium truncate">{card.name}</span>
                        <span className="block text-xs text-muted mt-0.5">Vence dia {card.dueDay}</span>
                      </span>
                      <span className="text-sm font-semibold tabular">
                        <MoneyText cents={card.openInvoiceCents} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="Casamento" action={<SectionLink href="/casamento">Abrir</SectionLink>}>
            <Link
              href="/casamento"
              className="block rounded-card border border-border bg-surface p-4 hover:border-ring transition-colors"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium">
                  {wedding.weddingDate && wedding.daysRemaining >= 0
                    ? `Faltam ${wedding.daysRemaining} dias`
                    : "Nosso planejamento"}
                </span>
                <span className="text-sm text-muted tabular">{wedding.progressPercentage}% garantido</span>
              </span>
              <ProgressBar value={wedding.progressPercentage} size="sm" className="mt-3" />
              <span className="block mt-3 text-sm text-muted">
                <MoneyText cents={wedding.reserveCents} className="font-medium text-foreground" /> guardados pelos dois
                {wedding.committedCents > 0 && (
                  <>
                    . Os fornecedores somam <MoneyText cents={wedding.committedCents} />.
                  </>
                )}
              </span>
            </Link>
          </Section>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <React.Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </React.Suspense>
  );
}
