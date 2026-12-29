"use client";

import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getAccountsAction } from "@/actions/contas";
import { toggleTransactionStatusAction } from "@/actions/transacoes";
import { AccountOption } from "@/components/financas/AccountOption";
import { ListSkeleton } from "@/components/ui/EmptyState";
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
      .catch((err: unknown) => toast.error(getErrorMessage(err, "Não foi possível buscar as contas")));
  }, []);

  const handleChoose = async (accountId: string) => {
    try {
      setIsSaving(true);
      await toggleTransactionStatusAction(transaction.id, accountId);
      toast.success("Marcado como pago");
      onClose();
      onSuccess();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível atualizar. Tente de novo."));
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Qual conta foi usada?"
      description={`${transaction.description} ainda não tem conta. Escolha uma para o saldo ficar certo.`}
      maxWidth="sm"
    >
      {!accounts ? (
        <ListSkeleton rows={2} />
      ) : accounts.length === 0 ? (
        <p className="text-sm">Cadastre uma conta primeiro, na tela Contas.</p>
      ) : (
        <div className="space-y-2">
          {accounts.map((account) => (
            <AccountOption
              key={account.id}
              account={account}
              disabled={isSaving}
              onClick={() => handleChoose(account.id)}
            />
          ))}
        </div>
      )}
    </Modal>
  );
}
