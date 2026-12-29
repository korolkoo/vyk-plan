"use client";

import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { History, Trash2 } from "lucide-react";
import {
  deleteContributionAction,
  getGoalContributionsAction,
  type GoalContributionItem,
  type GoalWithDetails,
} from "@/actions/metas";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList } from "@/components/ui/EntryRow";
import { Modal } from "@/components/ui/Modal";
import { MoneyText } from "@/components/ui/MoneyText";
import { getErrorMessage } from "@/utils/errors";
import { formatDate } from "@/utils/format";

interface GoalDetailsModalProps {
  goal: GoalWithDetails;
  onClose: () => void;
  onContribute: (mode: "deposit" | "withdraw") => void;
  onSuccess?: () => void;
}

/** Tudo que já foi guardado e retirado de uma meta. */
export function GoalDetailsModal({ goal, onClose, onContribute, onSuccess }: GoalDetailsModalProps) {
  const [contributions, setContributions] = useState<GoalContributionItem[] | null>(null);
  const [toDelete, setToDelete] = useState<GoalContributionItem | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getGoalContributionsAction(goal.id);
      if (!res.success || !res.contributions) throw new Error(res.error);
      setContributions(res.contributions);
    } catch (err: unknown) {
      setContributions([]);
      toast.error(getErrorMessage(err, "Não foi possível carregar o histórico"));
    }
  }, [goal.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void load();
  }, [load]);

  const handleDelete = async () => {
    if (!toDelete) return;
    try {
      const res = await deleteContributionAction(toDelete.id);
      if (!res.success) throw new Error(res.error);
      toast.success("Registro excluído");
      setContributions((current) => current?.filter((c) => c.id !== toDelete.id) ?? null);
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível excluir. Tente de novo."));
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={goal.name}
      description="Histórico"
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="lg" onClick={() => onContribute("withdraw")} disabled={goal.savedCents <= 0}>
            Retirar
          </Button>
          <Button size="lg" onClick={() => onContribute("deposit")}>
            Guardar
          </Button>
        </div>
      }
    >
      {!contributions ? (
        <ListSkeleton rows={3} />
      ) : contributions.length === 0 ? (
        <EmptyState icon={History} title="Nada guardado ainda" />
      ) : (
        <EntryList>
          {contributions.map((item) => {
            const isWithdrawal = item.amountCents < 0;
            return (
              <li key={item.id} className="flex items-center gap-2 min-h-16 pl-4 pr-1.5 bg-background">
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium truncate">
                    {item.note || (isWithdrawal ? "Retirada" : "Guardado")}
                  </span>
                  <span className="block text-xs text-muted mt-0.5">{formatDate(item.date)}</span>
                </span>
                <span className={`text-sm font-semibold tabular ${isWithdrawal ? "" : "text-income"}`}>
                  <MoneyText cents={Math.abs(item.amountCents)} prefix={isWithdrawal ? "−" : "+"} />
                </span>
                <button
                  type="button"
                  onClick={() => setToDelete(item)}
                  aria-label={`Excluir registro de ${formatDate(item.date)}`}
                  className="w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-expense"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            );
          })}
        </EntryList>
      )}

      <ConfirmModal
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
        title="Excluir registro?"
        description="O valor guardado na meta é recalculado."
        confirmText="Excluir"
      />
    </Modal>
  );
}
