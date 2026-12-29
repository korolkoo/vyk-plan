"use client";

import React from "react";
import { formatNumberOnly } from "@/utils/format";
import { parseMoneyToCents } from "@/utils/money";

const MAX_CENTS = 999_999_999;

export interface MoneyInputProps {
  id: string;
  label: string;
  cents: number;
  onChange: (cents: number) => void;
  /** "lg": valor em destaque no topo do formulário */
  size?: "md" | "lg";
  error?: string;
  helperText?: string;
  autoFocus?: boolean;
}

/** Campo de dinheiro igual ao dos bancos: os números entram pelos centavos (1250 vira 12,50). */
export function MoneyInput({
  id,
  label,
  cents,
  onChange,
  size = "md",
  error,
  helperText,
  autoFocus,
}: MoneyInputProps) {
  const isLarge = size === "lg";
  const messageId = error || helperText ? `${id}-message` : undefined;

  const handleChange = (text: string) => {
    const next = Number(text.replace(/\D/g, "") || 0);
    if (next <= MAX_CENTS) onChange(next);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = parseMoneyToCents(e.clipboardData.getData("text"));
    e.preventDefault();
    if (pasted !== null && Math.abs(pasted) <= MAX_CENTS) onChange(Math.abs(pasted));
  };

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className={isLarge ? "block text-sm text-muted" : "block text-sm font-medium text-foreground"}
      >
        {label}
      </label>
      <div
        className={
          isLarge
            ? `flex items-baseline gap-2 border-b-2 pb-1 transition-colors ${
                error ? "border-expense" : "border-border focus-within:border-ring"
              }`
            : `flex items-center gap-2 min-h-11 px-3 rounded-xl border bg-surface transition-colors ${
                error ? "border-expense" : "border-border focus-within:border-ring"
              }`
        }
      >
        <span className={`text-muted ${isLarge ? "text-xl" : "text-sm"}`} aria-hidden="true">
          R$
        </span>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0,00"
          value={cents > 0 ? formatNumberOnly(cents) : ""}
          onChange={(e) => handleChange(e.target.value)}
          onPaste={handlePaste}
          autoFocus={autoFocus}
          aria-invalid={!!error}
          aria-describedby={messageId}
          className={`w-full min-w-0 bg-transparent tabular text-foreground placeholder:text-muted/50 outline-none ${
            isLarge ? "!text-4xl font-semibold tracking-tight" : "text-sm font-medium"
          }`}
        />
      </div>
      {(error || helperText) && (
        <p id={messageId} className={`text-sm ${error ? "text-expense" : "text-muted"}`}>
          {error ?? helperText}
        </p>
      )}
    </div>
  );
}
