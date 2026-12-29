import React from "react";

/** Painel azul da marca, com o número mais importante da tela. Um por tela. */
export function HeroPanel({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-card bg-navy text-aurora p-5 sm:p-6 ${className}`.trim()}>{children}</div>
  );
}

export interface StatItem {
  label: string;
  value: React.ReactNode;
  tone?: "default" | "income" | "expense" | "warning";
}

const TONES = {
  default: "text-foreground",
  income: "text-income",
  expense: "text-expense",
  warning: "text-warning",
};

/**
 * Dois ou três números lado a lado, no mesmo cartão. As colunas são iguais e só
 * alargam quando um valor não cabe. `note` explica o que entra na conta.
 */
export function StatRow({ items, note }: { items: StatItem[]; note?: string }) {
  return (
    <div className="@container">
      <dl className="grid grid-flow-col auto-cols-[minmax(max-content,1fr)] divide-x divide-border rounded-card border border-border bg-surface">
        {items.map((item) => (
          <div key={item.label} className="px-2.5 @sm:px-3 py-3">
            <dt className="text-xs text-muted">{item.label}</dt>
            <dd className={`mt-0.5 text-sm @lg:text-lg font-semibold tabular ${TONES[item.tone ?? "default"]}`}>
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-2 text-xs text-muted">{note}</p>}
    </div>
  );
}
