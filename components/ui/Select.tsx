import React from "react";
import { ChevronDown } from "lucide-react";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: string;
  helperText?: string;
}

export function Select({ id, label, helperText, className = "", children, ...props }: SelectProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          className={`w-full min-h-11 appearance-none rounded-xl border border-border bg-surface pl-3 pr-9 text-sm text-foreground focus:outline-none focus:border-ring ${className}`.trim()}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none"
          aria-hidden="true"
        />
      </div>
      {helperText && <p className="text-sm text-muted">{helperText}</p>}
    </div>
  );
}
