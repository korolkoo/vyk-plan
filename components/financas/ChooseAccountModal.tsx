"use client";

import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getAccountsAction } from "@/actions/contas";
import { toggleTransactionStatusAction } from "@/actions/transacoes";
import { MoneyText } from "@/components/ui/MoneyText";
import { Modal } from "@/components/ui/Modal";
import { getErrorMessage } from "@/utils/errors";
import type { BankAccountWithBalance } from "@/types/types";

interface ChooseAccountModalProps {
  transaction: { id: string; description: string };
  onClose: () => void;
  onSuccess: () => void;
}

/** Pergunta de qual conta o dinheiro saiu (ou entrou) antes de marcar como pago. */
export function ChooseAccountModal({ transaction, onClose, onSuccess }: ChooseAccountModalProps) {
  const [accounts, setAccounts] = useState<BankAccountWithBalance[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getAccountsAction()
      .then(setAccounts)
      .catch((err: unknown) => toast.error(getErrorMessage(err, "Erro ao buscar contas")));
  }, []);

  const handleChoose = async (accountId: string) => {
    try {
      setIsSaving(true);
      await toggleTransactionStatusAction(transaction.id, accountId);
      toast.success("Marcado como pago!");
      onClose();
      onSuccess();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Erro ao atualizar status"));
      setIsSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Qual conta foi usada?" maxWidth="sm">
      <p className="text-sm text-muted mb-4">
        {transaction.description} ainda não tem conta. Escolha uma para o saldo ficar certo.
      </p>
      {accounts?.length === 0 && (
        <p className="text-sm text-foreground">Cadastre uma conta primeiro, na tela Contas.</p>
      )}
      <ul className="space-y-2">
        {accounts?.map((account) => (
          <li key={account.id}>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleChoose(account.id)}
              className="w-full min-h-12 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-border bg-surface text-left text-foreground hover:bg-background focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
            >
              <span className="flex items-center gap-2 font-medium">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: account.color }}
                />
                {account.name}
              </span>
              <span className="text-sm text-muted tabular">
                <MoneyText cents={account.currentBalanceCents} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
