import React from "react";

export interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="px-5 py-8 text-center">
      <Icon className="w-6 h-6 mx-auto text-muted" />
      <p className="mt-3 text-sm font-medium text-foreground">{title}</p>
      {description && <p className="mt-1 text-sm text-muted max-w-xs mx-auto">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

/** Espaço reservado enquanto a lista carrega, para a tela não pular. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Carregando"
      className="rounded-card border border-border bg-surface divide-y divide-border overflow-hidden"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 h-16 animate-pulse">
          <span className="w-6 h-6 rounded-full bg-border/60" />
          <span className="flex-1 space-y-2">
            <span className="block h-3 w-2/5 rounded bg-border/60" />
            <span className="block h-2.5 w-1/4 rounded bg-border/40" />
          </span>
          <span className="h-3 w-16 rounded bg-border/60" />
        </div>
      ))}
    </div>
  );
}
