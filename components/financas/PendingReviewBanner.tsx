"use client";

import React, { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import Link from "next/link";
import { Bell, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { Chip, ChipRow } from "@/components/ui/Chip";
import { MoneyText } from "@/components/ui/MoneyText";
import { Section } from "@/components/ui/PageHeader";
import { formatCurrency } from "@/utils/format";
import {
  getPendingAutoTransactionsAction,
  confirmAutoTransactionCategoryAction,
  dismissAutoTransactionAction,
  getDueRemindersAction,
  type PendingAutoTransaction,
  type DueReminder,
} from "@/actions/automacao";
import { getCategoriesAction } from "@/actions/categorias";
import type { Category } from "@/types/types";

interface PendingReviewBannerProps {
  onUpdated?: () => void;
}

export function PendingReviewBanner({ onUpdated }: PendingReviewBannerProps) {
  const [pendingTxs, setPendingTxs] = useState<PendingAutoTransaction[]>([]);
  const [dueReminders, setDueReminders] = useState<DueReminder[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeSelectTxId, setActiveSelectTxId] = useState<string | null>(null);
  const [isProcessingId, setIsProcessingId] = useState<string | null>(null);

  // Solicita permissão para notificações nativas do navegador / PWA se suportado
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
    }
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [txs, remindersData, cats] = await Promise.all([
        getPendingAutoTransactionsAction(),
        getDueRemindersAction(),
        getCategoriesAction(),
      ]);
      setPendingTxs(txs);
      setDueReminders(remindersData.reminders);
      setCategories(cats);

      // Dispara notificação nativa se houver pendências e permissão concedida
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        if (txs.length > 0) {
          const first = txs[0];
          new Notification("vyk: nova movimentação", {
            body: `${first.establishment || first.description} - ${formatCurrency(first.amountCents)}. Toque para escolher a categoria.`,
            icon: "/icon-192.png",
          });
        } else if (remindersData.reminders.length > 0) {
          const today = remindersData.reminders.filter((r) => r.isToday);
          if (today.length > 0) {
            new Notification("vyk: conta vence hoje", {
              body: `${today.length === 1 ? "1 conta vence" : `${today.length} contas vencem`} hoje`,
              icon: "/icon-192.png",
            });
          }
        }
      }
    } catch (e) {
      console.error("Erro ao carregar notificações pendentes:", e);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadData();
  }, [loadData]);

  const handleConfirmCategory = async (txId: string, categoryId: string) => {
    setIsProcessingId(txId);
    try {
      await confirmAutoTransactionCategoryAction(txId, categoryId);
      toast.success("Categoria salva");
      setPendingTxs((prev) => prev.filter((t) => t.id !== txId));
      if (onUpdated) onUpdated();
    } catch {
      toast.error("Erro ao confirmar categoria");
    } finally {
      setIsProcessingId(null);
    }
  };

  const handleDismiss = async (txId: string) => {
    setIsProcessingId(txId);
    try {
      await dismissAutoTransactionAction(txId);
      toast.success("Movimentação descartada");
      setPendingTxs((prev) => prev.filter((t) => t.id !== txId));
      if (onUpdated) onUpdated();
    } catch {
      toast.error("Erro ao descartar movimentação");
    } finally {
      setIsProcessingId(null);
    }
  };

  if (pendingTxs.length === 0 && dueReminders.length === 0) {
    return null;
  }

  const reminderText = (reminder: DueReminder) =>
    `${reminder.title} ${reminder.isToday ? "vence hoje" : "vence amanhã"}`;

  return (
    <div className="space-y-3">
      {dueReminders.length > 0 && (
        <Link
          href="/calendario"
          className="flex items-center gap-3 min-h-14 px-4 py-3 rounded-card border border-warning/50 bg-surface hover:border-warning transition-colors"
        >
          <Bell className="w-5 h-5 text-warning shrink-0" />
          <span className="min-w-0 text-sm">
            <span className="block font-medium truncate">{reminderText(dueReminders[0])}</span>
            {dueReminders.length > 1 && (
              <span className="block text-xs text-muted mt-0.5">
                e mais {dueReminders.length - 1} até amanhã
              </span>
            )}
          </span>
        </Link>
      )}

      {pendingTxs.length > 0 && (
        <Section title={pendingTxs.length === 1 ? "O que foi isso?" : `O que foram estes ${pendingTxs.length}?`}>
          <ul className="rounded-card border border-border bg-surface divide-y divide-border overflow-hidden">
            {pendingTxs.map((tx) => {
              const isIncome = tx.type === "income";
              const isBusy = isProcessingId === tx.id;
              const hasSuggestion = !!tx.suggestedCategoryId && !!tx.suggestedCategoryName;
              const showAll = !hasSuggestion || activeSelectTxId === tx.id;
              const options = categories.filter((c) => c.kind === (isIncome ? "income" : "expense"));

              return (
                <li key={tx.id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium truncate">
                        {tx.establishment || tx.description}
                      </span>
                      <span className="block text-xs text-muted mt-0.5">
                        {tx.channel === "credit_card" ? "Cartão Banrisul" : "Pix Banrisul"}, capturado do celular
                      </span>
                    </span>
                    <span className={`text-sm font-semibold tabular ${isIncome ? "text-income" : ""}`}>
                      <MoneyText cents={tx.amountCents} prefix={isIncome ? "+" : ""} />
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDismiss(tx.id)}
                      disabled={isBusy}
                      aria-label={`Descartar ${tx.establishment || tx.description}`}
                      className="-my-2.5 -mr-3 w-11 h-11 shrink-0 flex items-center justify-center rounded-xl text-muted hover:text-expense disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {showAll ? (
                    <ChipRow label="Escolher categoria">
                      {options.map((c) => (
                        <Chip key={c.id} disabled={isBusy} onClick={() => handleConfirmCategory(tx.id, c.id)}>
                          <CategoryIcon icon={c.icon} color={c.color} />
                          {c.name}
                        </Chip>
                      ))}
                    </ChipRow>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        className="flex-1 min-w-0"
                        disabled={isBusy}
                        onClick={() => handleConfirmCategory(tx.id, tx.suggestedCategoryId!)}
                      >
                        <Check className="w-4 h-4 shrink-0" />
                        <span className="truncate">{tx.suggestedCategoryName}</span>
                      </Button>
                      <Button variant="secondary" disabled={isBusy} onClick={() => setActiveSelectTxId(tx.id)}>
                        Outra
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      )}
    </div>
  );
}
