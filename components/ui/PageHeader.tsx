import React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export interface PageHeaderProps {
  title: string;
  description?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, backHref, backLabel, actions }: PageHeaderProps) {
  return (
    <header>
      {backHref && (
        <Link
          href={backHref}
          className="-ml-1 inline-flex items-center gap-1 min-h-11 pr-3 text-sm text-muted hover:text-foreground transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          {backLabel ?? "Voltar"}
        </Link>
      )}
      <div className="flex items-center justify-between gap-3 min-h-11">
        <h1 className="text-2xl sm:text-3xl text-foreground min-w-0">{title}</h1>
        {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {description && <p className="text-sm text-muted mt-0.5">{description}</p>}
    </header>
  );
}

export interface SectionProps {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function Section({ title, action, children, className = "" }: SectionProps) {
  return (
    <section className={`space-y-2 ${className}`.trim()}>
      <div className="flex items-center justify-between gap-3 min-h-9">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SectionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center min-h-9 text-sm font-medium text-muted hover:text-foreground underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}
