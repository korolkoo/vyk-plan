"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface MonthNavProps {
  onPrev: () => void;
  onNext: () => void;
  /** Só aparece quando a tela está em outro mês */
  onToday?: () => void;
}

export function MonthNav({ onPrev, onNext, onToday }: MonthNavProps) {
  const button =
    "w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-foreground hover:bg-surface transition-colors";
  return (
    <div className="flex items-center">
      {onToday && (
        <button
          type="button"
          onClick={onToday}
          className="min-h-11 px-3 rounded-xl text-sm font-medium text-foreground hover:bg-surface"
        >
          Hoje
        </button>
      )}
      <button type="button" onClick={onPrev} aria-label="Mês anterior" className={button}>
        <ChevronLeft className="w-5 h-5" />
      </button>
      <button type="button" onClick={onNext} aria-label="Próximo mês" className={button}>
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}
