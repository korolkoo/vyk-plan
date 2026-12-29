import React from "react";

/** Botão quadrado de ícone usado para tema, privacidade e sair. */
export function IconToggle({ className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`w-11 h-11 flex items-center justify-center rounded-xl border border-border bg-surface text-foreground hover:border-ring transition-colors ${className}`.trim()}
      {...props}
    />
  );
}
