"use client";

import React, { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  /** Fica sempre visível no rodapé, mesmo com o conteúdo rolando */
  footer?: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl";
}

/** Janelas abertas, da mais antiga para a mais nova. Só a última responde ao teclado. */
const openModals: string[] = [];

const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const subscribeNever = () => () => {};

/** No celular abre como uma folha vinda de baixo; no computador, como janela central. */
export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = "md",
}: ModalProps) {
  const id = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const isClient = useSyncExternalStore(subscribeNever, () => true, () => false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    openModals.push(id);
    document.body.style.overflow = "hidden";

    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (openModals[openModals.length - 1] !== id) return;
      if (e.key === "Escape") onCloseRef.current();
      if (e.key !== "Tab" || !panelRef.current) return;

      const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panelRef.current)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      openModals.splice(openModals.indexOf(id), 1);
      if (openModals.length === 0) document.body.style.overflow = "";
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, [isOpen, id]);

  if (!isOpen || !isClient) return null;

  const maxWidthStyles = {
    sm: "sm:max-w-sm",
    md: "sm:max-w-md",
    lg: "sm:max-w-lg",
    xl: "sm:max-w-xl",
  }[maxWidth];

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-6">
      <div className="fixed inset-0 bg-navy-deep/70" onClick={onClose} aria-hidden="true" />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? `${id}-title` : undefined}
        tabIndex={-1}
        className={`relative z-10 w-full ${maxWidthStyles} max-h-[92dvh] [--gutter:1.25rem] flex flex-col bg-surface text-foreground rounded-t-2xl sm:rounded-card border border-border shadow-xl outline-none animate-sheet-in`}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-2 top-2 z-20 w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-foreground hover:bg-background transition-colors"
          aria-label="Fechar"
        >
          <X className="w-5 h-5" />
        </button>

        {title && (
          <div className="shrink-0 px-5 sm:px-6 pt-4 pb-3 pr-14">
            <h2 id={`${id}-title`} className="text-lg font-semibold tracking-tight">
              {title}
            </h2>
            {description && <p className="text-sm text-muted mt-0.5">{description}</p>}
          </div>
        )}

        <div
          className={`min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-6 ${title ? "pt-1" : "pt-5"} ${
            footer ? "pb-5" : "pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          }`}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-border px-5 sm:px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
