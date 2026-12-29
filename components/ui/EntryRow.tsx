"use client";

import React from "react";
import { Check } from "lucide-react";
import { MoneyText } from "./MoneyText";

export interface EntryRowProps {
  title: string;
  subtitle?: React.ReactNode;
  amountCents?: number;
  kind: "income" | "expense" | "transfer";
  isPaid?: boolean;
  /** Com onToggle aparece o botão de marcar; sem ele, o ícone */
  onToggle?: () => void;
  icon?: React.ComponentType<{ className?: string }>;
  onOpen?: () => void;
}

/** Linha padrão de lançamento: marcar como pago, ver o que é e abrir para editar. */
export function EntryRow({
  title,
  subtitle,
  amountCents,
  kind,
  isPaid = false,
  onToggle,
  icon: Icon,
  onOpen,
}: EntryRowProps) {
  const doneLabel = kind === "income" ? "recebido" : "pago";

  const content = (
    <>
      <span className="flex-1 min-w-0">
        <span className={`block text-sm font-medium truncate ${isPaid && onToggle ? "text-muted" : "text-foreground"}`}>
          {title}
        </span>
        {subtitle && <span className="block text-xs text-muted truncate mt-0.5">{subtitle}</span>}
      </span>
      {amountCents !== undefined && (
        <span
          className={`shrink-0 text-sm font-semibold tabular ${
            kind === "income" ? "text-income" : isPaid && onToggle ? "text-muted" : "text-foreground"
          }`}
        >
          <MoneyText cents={amountCents} prefix={kind === "income" ? "+" : ""} />
        </span>
      )}
    </>
  );

  return (
    <li className="flex items-center min-h-16 pl-1.5">
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={isPaid}
          aria-label={`Marcar ${title} como ${isPaid ? "pendente" : doneLabel}`}
          className="group shrink-0 w-11 h-11 flex items-center justify-center rounded-xl"
        >
          <span
            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
              isPaid
                ? "bg-income border-income text-surface animate-check-pop"
                : "border-muted/60 group-hover:border-income text-transparent group-hover:text-income"
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
          </span>
        </button>
      ) : (
        <span className="shrink-0 w-11 h-11 flex items-center justify-center text-muted" aria-hidden="true">
          {Icon && <Icon className="w-5 h-5" />}
        </span>
      )}

      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="flex-1 min-w-0 self-stretch flex items-center gap-3 pl-1.5 pr-4 py-2 text-left rounded-lg hover:bg-background/60 transition-colors"
        >
          {content}
        </button>
      ) : (
        <div className="flex-1 min-w-0 flex items-center gap-3 pl-1.5 pr-4 py-2">{content}</div>
      )}
    </li>
  );
}

export function EntryList({ children }: { children: React.ReactNode }) {
  return (
    <ul className="rounded-card border border-border bg-surface divide-y divide-border overflow-hidden">
      {children}
    </ul>
  );
}
