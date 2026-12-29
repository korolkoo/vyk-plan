"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import toast from "react-hot-toast";
import { CreditCard as CardIcon } from "lucide-react";
import { getCategoriesAction } from "@/actions/categorias";
import { getCardInvoicesAction, getInvoiceDetailsAction } from "@/actions/faturas";
import { PayInvoiceModal } from "@/components/cartoes/PayInvoiceModal";
import { TransactionSheet } from "@/components/financas/TransactionSheet";
import { Button } from "@/components/ui/Button";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList, EntryRow } from "@/components/ui/EntryRow";
import { HeroPanel, StatRow } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { formatDate } from "@/utils/format";
import type { CardInvoiceWithTotal, Category, Transaction } from "@/types/types";

type InvoiceDetails = Awaited<ReturnType<typeof getInvoiceDetailsAction>>;

const shortDate = (isoDate: string) => formatDate(isoDate, { day: "numeric", month: "short", year: undefined });

/** "2026-12" vira "dez", e ganha o ano quando não é o atual */
function invoiceTabLabel(yearMonth: string, currentYear: string): string {
  const [year] = yearMonth.split("-");
  const month = formatDate(`${yearMonth}-01`, { day: undefined, month: "short", year: undefined }).replace(".", "");
  return year === currentYear ? month : `${month} ${year.slice(2)}`;
}

function getInvoiceSummary(invoice: CardInvoiceWithTotal, today: string): string {
  if (invoice.totalCents === 0) return `Fecha ${shortDate(invoice.closingDate)}`;
  if (invoice.outstandingCents <= 0) return "Paga";
  if (invoice.dueDate < today) return `Venceu ${shortDate(invoice.dueDate)}`;
  if (invoice.closingDate < today) return `Fechada, vence ${shortDate(invoice.dueDate)}`;
  return `Fecha ${shortDate(invoice.closingDate)}, vence ${shortDate(invoice.dueDate)}`;
}

function CardInvoicesContent() {
  const params = useParams();
  const cardId = typeof params?.id === "string" ? params.id : "";
  const [today] = useState(() => getLocalTodayDateString());

  const [invoices, setInvoices] = useState<CardInvoiceWithTotal[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [details, setDetails] = useState<{ invoiceId: string; data: InvoiceDetails } | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const loadInvoices = useCallback(async () => {
    try {
      const [invoiceList, categoryList] = await Promise.all([getCardInvoicesAction(cardId), getCategoriesAction()]);
      setInvoices(invoiceList);
      setCategories(categoryList);
      // Abre na primeira que ainda falta pagar
      const initial =
        invoiceList.find((i) => i.outstandingCents > 0) ??
        invoiceList.find((i) => i.status === "open") ??
        invoiceList[0];
      setSelectedId((current) => current ?? initial?.id ?? null);
    } catch (err: unknown) {
      setInvoices((current) => current ?? []);
      toast.error(getErrorMessage(err, "Não foi possível carregar as faturas"));
    }
  }, [cardId]);

  const requestRef = useRef(0);
  const loadDetails = useCallback(async () => {
    if (!selectedId) return;
    const request = ++requestRef.current;
    try {
      const data = await getInvoiceDetailsAction(selectedId);
      if (request === requestRef.current) setDetails({ invoiceId: selectedId, data });
    } catch (err: unknown) {
      if (request === requestRef.current) toast.error(getErrorMessage(err, "Não foi possível carregar as compras"));
    }
  }, [selectedId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadInvoices();
  }, [loadInvoices]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadDetails();
  }, [loadDetails]);
  useOnDataRefresh(loadInvoices);
  useOnDataRefresh(loadDetails);

  // A fatura escolhida pode estar fora da tela, no meio da lista de meses
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tabsRef.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [selectedId]);

  const reload = () => {
    void loadInvoices();
    void loadDetails();
  };

  const invoice = invoices?.find((i) => i.id === selectedId) ?? null;
  const card = details?.data.card;
  const purchases = details?.invoiceId === selectedId ? details.data.purchases : null;

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title={card?.name ?? "Fatura"} backHref="/cartoes" backLabel="Cartões" />

      {!invoices ? (
        <ListSkeleton rows={5} />
      ) : !invoice ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState icon={CardIcon} title="Nenhuma fatura ainda" />
        </div>
      ) : (
        <>
          <div
            ref={tabsRef}
            role="group"
            aria-label="Mês da fatura"
            className="flex gap-2 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0"
          >
            {invoices.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === selectedId}
                onClick={() => setSelectedId(item.id)}
                className={`shrink-0 min-h-14 px-3.5 rounded-xl border text-left transition-colors ${
                  item.id === selectedId
                    ? "bg-accent text-accent-foreground border-accent"
                    : "bg-surface border-border hover:border-ring"
                }`}
              >
                <span className="block text-sm font-semibold capitalize">
                  {invoiceTabLabel(item.referenceMonth, today.slice(0, 4))}
                </span>
                <span
                  className={`block text-xs tabular ${item.id === selectedId ? "text-accent-foreground/80" : "text-muted"}`}
                >
                  <MoneyText cents={item.totalCents} className="!text-inherit" />
                </span>
              </button>
            ))}
          </div>

          <HeroPanel>
            <p className="text-sm text-powder">
              {invoice.outstandingCents > 0 ? "Falta pagar" : "Total da fatura"}
            </p>
            <p className="mt-1 text-4xl font-semibold tracking-tight tabular">
              <MoneyText
                cents={invoice.outstandingCents > 0 ? invoice.outstandingCents : invoice.totalCents}
                className="!text-inherit"
              />
            </p>
            <p className="mt-1 text-sm text-powder">{getInvoiceSummary(invoice, today)}</p>
            {invoice.outstandingCents > 0 && (
              <Button size="lg" className="w-full mt-4" onClick={() => setIsPaying(true)}>
                Pagar fatura
              </Button>
            )}
          </HeroPanel>
          <StatRow
            items={[
              { label: "Total", value: <MoneyText cents={invoice.totalCents} /> },
              { label: invoice.closingDate < today ? "Fechou" : "Fecha", value: shortDate(invoice.closingDate) },
              { label: invoice.dueDate < today ? "Venceu" : "Vence", value: shortDate(invoice.dueDate) },
            ]}
          />

          <Section title="Compras">
            {!purchases ? (
              <ListSkeleton rows={4} />
            ) : purchases.length === 0 ? (
              <div className="rounded-card border border-border bg-surface">
                <EmptyState icon={CardIcon} title="Nenhuma compra nesta fatura" />
              </div>
            ) : (
              <EntryList>
                {purchases.map((tx) => (
                  <EntryRow
                    key={tx.id}
                    title={tx.description}
                    subtitle={[
                      shortDate(tx.date),
                      categories.find((c) => c.id === tx.categoryId)?.name ?? "Sem categoria",
                      tx.installmentNumber && `parcela ${tx.installmentNumber} de ${tx.installmentTotal}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    amountCents={tx.amountCents}
                    kind={tx.type}
                    icon={CardIcon}
                    onOpen={() => setEditing(tx)}
                  />
                ))}
              </EntryList>
            )}
          </Section>
        </>
      )}

      <PayInvoiceModal
        isOpen={isPaying}
        onClose={() => setIsPaying(false)}
        onSuccess={reload}
        invoice={invoice}
        cardName={card?.name ?? ""}
        defaultAccountId={card?.paymentAccountId}
      />

      {editing && (
        <TransactionSheet
          transaction={{ ...editing, isRecurring: !!editing.recurrenceId }}
          categories={categories}
          onClose={() => setEditing(null)}
          onSuccess={reload}
        />
      )}
    </div>
  );
}

export default function CardInvoicesPage() {
  return (
    <React.Suspense fallback={<ListSkeleton rows={5} />}>
      <CardInvoicesContent />
    </React.Suspense>
  );
}
