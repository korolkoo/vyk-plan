"use client";

import React from "react";
import { formatCurrency } from "@/utils/format";
import { useIsClient } from "@/store/useIsClient";
import { usePrivacyStore } from "@/store/usePrivacyStore";

export interface MoneyTextProps extends React.HTMLAttributes<HTMLSpanElement> {
  cents: number;
  prefix?: string;
  mask?: string;
}

export function MoneyText({
  cents,
  prefix,
  mask = "••••••",
  className = "",
  ...props
}: MoneyTextProps) {
  const { isPrivate } = usePrivacyStore();
  // A preferência fica no navegador, então o servidor sempre desenha o valor
  const isClient = useIsClient();

  if (isClient && isPrivate) {
    return (
      <span
        className={`tabular select-none tracking-widest text-muted/70 font-mono ${className}`.trim()}
        title="Valor escondido"
        {...props}
      >
        {mask}
      </span>
    );
  }

  return (
    <span className={`tabular ${className}`.trim()} {...props}>
      {prefix}
      {formatCurrency(cents)}
    </span>
  );
}
