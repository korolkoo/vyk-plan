"use client";

import React from "react";
import { MoneyText } from "@/components/ui/MoneyText";
import type { BankAccountWithBalance } from "@/types/types";

export function AccountOption({
  account,
  selected,
  ...props
}: { account: BankAccountWithBalance; selected?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`w-full min-h-13 flex items-center gap-3 px-3.5 py-2.5 rounded-xl border bg-background text-left transition-colors disabled:opacity-60 ${
        selected ? "border-accent ring-1 ring-accent" : "border-border hover:border-ring"
      }`}
      {...props}
    >
      <span className="w-1 h-7 rounded-full shrink-0" style={{ backgroundColor: account.color }} aria-hidden="true" />
      <span className="flex-1 min-w-0 truncate text-sm font-medium">{account.name}</span>
      <span className="text-sm text-muted tabular">
        <MoneyText cents={account.currentBalanceCents} />
      </span>
    </button>
  );
}
