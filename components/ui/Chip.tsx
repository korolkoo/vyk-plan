"use client";

import React from "react";

export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}

/** Opção de um toque. Usada no lugar das listas do navegador, que são lentas no celular. */
export function Chip({ selected = false, className = "", children, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`shrink-0 inline-flex items-center gap-2 min-h-11 px-3.5 rounded-xl border text-sm transition-colors active:scale-[0.98] disabled:opacity-50 ${
        selected
          ? "bg-accent text-accent-foreground border-accent font-semibold"
          : "bg-background text-foreground border-border hover:border-ring"
      } ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  );
}

/** Linha de opções que rola para o lado, encostando nas bordas (--gutter é a margem da tela ou da folha). */
export function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex gap-2 overflow-x-auto scrollbar-none -mx-[var(--gutter)] px-[var(--gutter)] sm:mx-0 sm:px-0 sm:flex-wrap"
    >
      {children}
    </div>
  );
}
