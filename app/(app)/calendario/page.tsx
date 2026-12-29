"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { CalendarCheck, CreditCard, Eye, EyeOff, Plus } from "lucide-react";
import { getCalendarEventsAction, type CalendarEvent } from "@/actions/calendario";
import { getCategoriesAction } from "@/actions/categorias";
import { toggleWeddingInstallmentPaidAction } from "@/actions/casamento";
import { toggleTransactionStatusAction } from "@/actions/transacoes";
import { MonthGrid } from "@/components/calendario/MonthGrid";
import { ChooseAccountModal } from "@/components/financas/ChooseAccountModal";
import { TransactionSheet } from "@/components/financas/TransactionSheet";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList, EntryRow } from "@/components/ui/EntryRow";
import { StatRow } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { MonthNav } from "@/components/ui/MonthNav";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { usePrivacyStore } from "@/store/usePrivacyStore";
import { useQuickAdd } from "@/store/useQuickAdd";
import { buildMonthCells, getEventTotals, shiftMonth } from "@/utils/calendar";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { getEntryTitle } from "@/utils/finance";
import { formatDate, formatYearMonth } from "@/utils/format";
import type { Category } from "@/types/types";

const SWIPE_DISTANCE = 60;
const MAX_UPCOMING = 4;

const isClosing = (event: CalendarEvent) => event.type === "card_closing";
/** Compra no cartão é paga junto com a fatura, e a fatura é paga na tela do cartão */
const canToggle = (event: CalendarEvent) =>
  event.type === "wedding" || (event.type !== "card_due" && !isClosing(event) && !event.isCardPurchase);

function getSubtitle(event: CalendarEvent, today: string): string {
  if (isClosing(event)) return "Compras depois deste dia vão para a próxima fatura";
  if (event.type === "card_due" && !event.amountCents) return "Sem compras nesta fatura";
  if (event.isCardPurchase) return `Compra no ${event.cardName ?? "cartão"}, paga com a fatura`;

  const isLate = event.status === "pending" && event.date < today;
  const situation =
    event.type === "income"
      ? event.status === "paid" ? "Recebido" : isLate ? "Atrasado" : "A receber"
      : event.status === "paid" ? "Pago" : isLate ? "Atrasado" : "Falta pagar";
  const origin = event.type === "wedding" ? "Casamento" : event.isRecurring ? "Conta fixa" : null;
  return origin ? `${situation} · ${origin}` : situation;
}

function CalendarioContent() {
  const router = useRouter();
  const openQuickAdd = useQuickAdd((s) => s.open);
  const { isPrivate } = usePrivacyStore();

  const [today] = useState(() => getLocalTodayDateString());
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loadedMonth, setLoadedMonth] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [hidePaid, setHidePaid] = useState(true);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [withoutAccount, setWithoutAccount] = useState<CalendarEvent | null>(null);

  // Trocar de mês rápido não pode deixar a resposta antiga cobrir a nova
  const requestRef = useRef(0);
  const loadEvents = useCallback(async () => {
    const request = ++requestRef.current;
    const [year, monthNumber] = month.split("-").map(Number);
    try {
      const data = await getCalendarEventsAction(year, monthNumber);
      if (request !== requestRef.current) return;
      setEvents(data);
      setLoadedMonth(month);
    } catch (err: unknown) {
      if (request !== requestRef.current) return;
      setEvents([]);
      setLoadedMonth(month);
      toast.error(getErrorMessage(err, "Não foi possível carregar o calendário"));
    }
  }, [month]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadEvents();
  }, [loadEvents]);
  useOnDataRefresh(loadEvents);

  useEffect(() => {
    getCategoriesAction().then(setCategories).catch(() => setCategories([]));
  }, []);

  const isLoading = loadedMonth !== month;

  const goToMonth = (next: string) => {
    setMonth(next);
    setSelectedDate(next === today.slice(0, 7) ? today : `${next}-01`);
  };

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    goToMonth(shiftMonth(month, dx < 0 ? 1 : -1));
  };

  const [year, monthNumber] = month.split("-").map(Number);
  const cells = useMemo(() => buildMonthCells(year, monthNumber), [year, monthNumber]);

  const { visibleByDay, settledDays } = useMemo(() => {
    const visibleByDay = new Map<string, CalendarEvent[]>();
    const settledDays = new Set<string>();
    if (isLoading) return { visibleByDay, settledDays };
    for (const event of events) {
      if (!isClosing(event) && event.status === "paid") {
        settledDays.add(event.date);
        if (hidePaid) continue;
      }
      visibleByDay.set(event.date, [...(visibleByDay.get(event.date) ?? []), event]);
    }
    return { visibleByDay, settledDays };
  }, [events, hidePaid, isLoading]);

  const monthTotals = getEventTotals(isLoading ? [] : events);
  const dayEvents = visibleByDay.get(selectedDate) ?? [];
  const dayTotals = getEventTotals(dayEvents);
  const upcoming = events
    .filter((e) => !isLoading && e.date > selectedDate && e.status === "pending" && !e.isCardPurchase && !!e.amountCents)
    .slice(0, MAX_UPCOMING);

  const setStatus = (id: string, status: CalendarEvent["status"]) =>
    setEvents((current) => current.map((e) => (e.id === id ? { ...e, status } : e)));

  // Marca na hora e volta atrás se o servidor recusar
  const handleToggle = async (event: CalendarEvent) => {
    const nextStatus = event.status === "paid" ? "pending" : "paid";
    setStatus(event.id, nextStatus);
    try {
      if (event.type === "wedding") {
        const res = await toggleWeddingInstallmentPaidAction(event.id, nextStatus === "paid");
        if (!res.success) throw new Error(res.error);
      } else {
        const { needsAccount } = await toggleTransactionStatusAction(event.id);
        if (needsAccount) {
          setStatus(event.id, event.status);
          setWithoutAccount(event);
          return;
        }
      }
      const doneText = event.type === "income" ? "recebido" : "pago";
      toast.success(`${event.title}: ${nextStatus === "paid" ? doneText : "voltou a ficar pendente"}`);
      await loadEvents();
    } catch (err: unknown) {
      setStatus(event.id, event.status);
      toast.error(getErrorMessage(err, "Não foi possível atualizar. Tente de novo."));
    }
  };

  const handleOpen = (event: CalendarEvent) => {
    if (event.type === "wedding") router.push("/casamento");
    else if (event.type === "card_due" || isClosing(event)) router.push(`/cartoes/${event.cardId}`);
    else setEditing(event);
  };

  const renderRow = (event: CalendarEvent, withDate = false) => (
    <EntryRow
      key={event.id}
      title={getEntryTitle({ id: event.id, description: event.title })}
      subtitle={
        withDate
          ? `${formatDate(event.date, { weekday: "short", day: "numeric", year: undefined, month: undefined })} · ${getSubtitle(event, today)}`
          : getSubtitle(event, today)
      }
      amountCents={event.amountCents}
      kind={event.type === "income" ? "income" : "expense"}
      isPaid={event.status === "paid"}
      onToggle={canToggle(event) ? () => handleToggle(event) : undefined}
      icon={CreditCard}
      onOpen={() => handleOpen(event)}
    />
  );

  const selectedLabel = formatDate(selectedDate, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: undefined,
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title={formatYearMonth(month).replace(" de ", " ")}
        actions={
          <MonthNav
            onPrev={() => goToMonth(shiftMonth(month, -1))}
            onNext={() => goToMonth(shiftMonth(month, 1))}
            onToday={month !== today.slice(0, 7) ? () => goToMonth(today.slice(0, 7)) : undefined}
          />
        }
      />

      <StatRow
        items={[
          { label: "Entra", value: <MoneyText cents={monthTotals.incomeCents} />, tone: "income" },
          { label: "Sai", value: <MoneyText cents={monthTotals.expenseCents} /> },
          { label: "Falta pagar", value: <MoneyText cents={monthTotals.pendingCents} />, tone: "expense" },
        ]}
        note={
          events.some((e) => e.type === "wedding" && e.status === "pending" && e.date.startsWith(month))
            ? "Falta pagar inclui o casamento, que sai da reserva."
            : undefined
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_22rem] gap-5 lg:gap-8 items-start">
        <div
          onTouchStart={(e) => {
            touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          }}
          onTouchEnd={handleTouchEnd}
          className={`-mx-2 sm:mx-0 transition-opacity ${isLoading ? "opacity-60" : ""}`}
        >
          <MonthGrid
            cells={cells}
            eventsByDay={visibleByDay}
            settledDays={settledDays}
            today={today}
            selectedDate={selectedDate}
            isPrivate={isPrivate}
            onSelect={setSelectedDate}
          />
          <button
            type="button"
            onClick={() => setHidePaid((v) => !v)}
            aria-pressed={!hidePaid}
            className="mt-1 mx-2 sm:mx-0 inline-flex items-center gap-2 min-h-11 text-sm text-muted hover:text-foreground"
          >
            {hidePaid ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {hidePaid ? "Mostrar o que já foi pago" : "Esconder o que já foi pago"}
          </button>
        </div>

        <div className="space-y-5">
          <Section
            title={selectedLabel.charAt(0).toUpperCase() + selectedLabel.slice(1)}
            action={
              dayTotals.netCents !== 0 && (
                <span
                  className={`text-sm font-semibold tabular ${dayTotals.netCents > 0 ? "text-income" : "text-expense"}`}
                >
                  <MoneyText cents={Math.abs(dayTotals.netCents)} prefix={dayTotals.netCents > 0 ? "+" : ""} />
                </span>
              )
            }
          >
            {isLoading ? (
              <ListSkeleton rows={2} />
            ) : dayEvents.length > 0 ? (
              <EntryList>{dayEvents.map((e) => renderRow(e))}</EntryList>
            ) : (
              <div className="rounded-card border border-border bg-surface">
                <EmptyState
                  icon={CalendarCheck}
                  title={settledDays.has(selectedDate) ? "Tudo pago neste dia" : "Nada marcado para este dia"}
                />
              </div>
            )}
            <Button variant="secondary" className="w-full" onClick={() => openQuickAdd(selectedDate)}>
              <Plus className="w-4 h-4" />
              Adicionar neste dia
            </Button>
          </Section>

          {upcoming.length > 0 && (
            <Section title="Depois, neste mês">
              <EntryList>{upcoming.map((e) => renderRow(e, true))}</EntryList>
            </Section>
          )}
        </div>
      </div>

      {editing && (
        <TransactionSheet
          transaction={{
            id: editing.id,
            description: editing.title,
            amountCents: editing.amountCents ?? 0,
            date: editing.date,
            type: editing.type === "income" ? "income" : "expense",
            categoryId: editing.categoryId ?? null,
            isRecurring: !!editing.isRecurring,
          }}
          categories={categories}
          onClose={() => setEditing(null)}
          onSuccess={loadEvents}
        />
      )}

      {withoutAccount && (
        <ChooseAccountModal
          transaction={{ id: withoutAccount.id, description: withoutAccount.title }}
          onClose={() => setWithoutAccount(null)}
          onSuccess={loadEvents}
        />
      )}
    </div>
  );
}

export default function CalendarioPage() {
  return (
    <React.Suspense fallback={<ListSkeleton rows={6} />}>
      <CalendarioContent />
    </React.Suspense>
  );
}
