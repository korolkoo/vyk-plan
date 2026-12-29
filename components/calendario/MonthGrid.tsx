"use client";

import React from "react";
import { Check } from "lucide-react";
import type { CalendarEvent } from "@/actions/calendario";
import { formatCurrency, formatDate } from "@/utils/format";
import { formatCompactMoney, getEventTotals, type CalendarCell } from "@/utils/calendar";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Marcas do que o total do dia não conta sozinho */
const MARKS: { type: CalendarEvent["type"]; className: string }[] = [
  { type: "card_closing", className: "bg-powder" },
  { type: "card_due", className: "bg-warning" },
  { type: "wedding", className: "bg-naples" },
];

interface MonthGridProps {
  cells: CalendarCell[];
  /** Eventos visíveis (já filtrados), por dia */
  eventsByDay: Map<string, CalendarEvent[]>;
  /** Dias em que tudo já foi pago */
  settledDays: Set<string>;
  today: string;
  selectedDate: string;
  isPrivate: boolean;
  onSelect: (isoDate: string) => void;
}

export function MonthGrid({
  cells,
  eventsByDay,
  settledDays,
  today,
  selectedDate,
  isPrivate,
  onSelect,
}: MonthGridProps) {
  return (
    <div>
      <div className="grid grid-cols-7 text-center text-xs text-muted pb-1" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day}>
            {day.charAt(0)}
            <span className="hidden sm:inline">{day.slice(1)}</span>
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
        {cells.map((cell) => {
          const events = eventsByDay.get(cell.isoDate) ?? [];
          const { netCents, incomeCents, expenseCents } = getEventTotals(events);
          const hasTotal = incomeCents > 0 || expenseCents > 0;
          const isPositive = netCents > 0;
          const isSelected = cell.isoDate === selectedDate;
          const isToday = cell.isoDate === today;
          const isSettled = events.length === 0 && settledDays.has(cell.isoDate);
          const marks = MARKS.filter((m) => events.some((e) => e.type === m.type));
          const hasPurchases = events.some((e) => e.isCardPurchase);

          if (!cell.isCurrentMonth) {
            return (
              <span
                key={cell.isoDate}
                aria-hidden="true"
                className="h-14 lg:h-24 pt-1.5 text-center lg:text-left lg:pl-2 text-sm text-muted/40"
              >
                {cell.day}
              </span>
            );
          }

          const spoken = [
            formatDate(cell.isoDate, { weekday: "long", day: "numeric", month: "long", year: undefined }),
            isToday && "hoje",
            events.length > 0 && `${events.length} ${events.length === 1 ? "item" : "itens"}`,
            hasTotal && !isPrivate && `${isPositive ? "entram" : "saem"} ${formatCurrency(Math.abs(netCents))}`,
            isSettled && "tudo pago",
          ]
            .filter(Boolean)
            .join(", ");

          return (
            <button
              key={cell.isoDate}
              type="button"
              onClick={() => onSelect(cell.isoDate)}
              aria-label={spoken}
              aria-pressed={isSelected}
              className={`h-14 lg:h-24 min-w-0 flex flex-col items-center lg:items-start pt-1.5 lg:px-2 rounded-lg border transition-colors ${
                isSelected
                  ? "bg-accent border-accent text-accent-foreground"
                  : isToday
                    ? "border-ring bg-surface"
                    : events.length > 0
                      ? "border-transparent bg-surface hover:border-border"
                      : "border-transparent hover:bg-surface"
              }`}
            >
              <span className={`text-sm leading-none ${isToday || isSelected ? "font-bold" : "font-medium"}`}>
                {cell.day}
              </span>

              {hasTotal && (
                <span
                  className={`mt-1 text-[11px] lg:text-sm leading-none font-medium tabular ${
                    isSelected ? "" : isPositive ? "text-income" : "text-expense"
                  }`}
                >
                  {isPrivate ? "•••" : `${isPositive ? "+" : ""}${formatCompactMoney(netCents)}`}
                </span>
              )}
              {isSettled && (
                <Check className={`mt-1 w-3 h-3 stroke-[3] ${isSelected ? "" : "text-income"}`} aria-hidden="true" />
              )}

              {events.length > 0 && (
                <span className="hidden lg:block w-full mt-1.5 text-left text-xs leading-snug opacity-80">
                  <span className="line-clamp-2 break-words hyphens-auto">
                    {events[0].title}
                    {events.length > 1 && ` e mais ${events.length - 1}`}
                  </span>
                </span>
              )}
              {(marks.length > 0 || (hasPurchases && !hasTotal)) && (
                <span className="lg:hidden mt-1 flex gap-1" aria-hidden="true">
                  {marks.map((m) => (
                    <span
                      key={m.type}
                      className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-accent-foreground" : m.className}`}
                    />
                  ))}
                  {hasPurchases && !hasTotal && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-accent-foreground" : "bg-muted"}`} />
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
