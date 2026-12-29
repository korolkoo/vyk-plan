"use client";

import React from "react";

export interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Switch({ label, description, checked, onChange, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="w-full min-h-11 flex items-center justify-between gap-3 text-left rounded-xl group"
    >
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="block text-sm text-muted">{description}</span>}
      </span>
      <span
        className={`shrink-0 w-12 h-7 p-0.5 rounded-full transition-colors group-disabled:opacity-50 ${checked ? "bg-income" : "bg-muted/40"}`}
        aria-hidden="true"
      >
        <span
          className={`block w-6 h-6 rounded-full bg-surface transition-transform ${checked ? "translate-x-5" : ""}`}
        />
      </span>
    </button>
  );
}
