"use client";

import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getAccountsAction } from "@/actions/contas";
import { payInvoiceAction } from "@/actions/faturas";
import { AccountOption } from "@/components/financas/AccountOption";
import { Button } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { MoneyText } from "@/components/ui/MoneyText";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { formatDate, formatYearMonth } from "@/utils/format";
import type { BankAccountWithBalance, CardInvoiceWithTotal } from "@/types/types";

interface PayInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  invoice: CardInvoiceWithTotal | null;
  cardName: string;
  defaultAccountId?: string | null;
}

export function PayInvoiceModal({ isOpen, invoice, ...props }: PayInvoiceModalProps) {
  return isOpen && invoice ? <PayInvoiceForm invoice={invoice} {...props} /> : null;
}

function PayInvoiceForm({
  onClose,
  onSuccess,
  invoice,
  cardName,
  defaultAccountId,
}: Omit<PayInvoiceModalProps, "isOpen" | "invoice"> & { invoice: CardInvoiceWithTotal }) {
  const [accounts, setAccounts] = useState<BankAccountWithBalance[] | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getAccountsAction()
      .then((list) => {
        setAccounts(list);
        setAccountId((list.find((a) => a.id === defaultAccountId) ?? list[0])?.id ?? null);
      })
      .catch((err: unknown) => toast.error(getErrorMessage(err, "Não foi possível buscar as contas")));
  }, [defaultAccountId]);

  const account = accounts?.find((a) => a.id === accountId);
  const isShort = !!account && account.currentBalanceCents < invoice.outstandingCents;

  const handlePay = async () => {
    if (!accountId) return;
    try {
      setIsSaving(true);
      await payInvoiceAction(invoice.id, accountId);
      toast.success("Fatura paga");
      onSuccess();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível registrar o pagamento. Tente de novo."));
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Pagar fatura"
      description={`${cardName}, ${formatYearMonth(invoice.referenceMonth).toLowerCase()}`}
      maxWidth="sm"
      footer={
        <Button size="lg" className="w-full" onClick={handlePay} isLoading={isSaving} disabled={!accountId}>
          Marcar como paga
        </Button>
      }
    >
      <div className="space-y-5">
        <div>
          <p className="text-3xl font-semibold tabular">
            <MoneyText cents={invoice.outstandingCents} />
          </p>
          <p className="text-sm text-muted mt-1">{invoice.dueDate < getLocalTodayDateString() ? "Venceu" : "Vence"} em {formatDate(invoice.dueDate)}</p>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">De qual conta saiu?</p>
          {!accounts ? (
            <ListSkeleton rows={2} />
          ) : accounts.length === 0 ? (
            <p className="text-sm text-muted">Cadastre uma conta primeiro, na tela Contas.</p>
          ) : (
            accounts.map((item) => (
              <AccountOption
                key={item.id}
                account={item}
                selected={item.id === accountId}
                onClick={() => setAccountId(item.id)}
              />
            ))
          )}
          {isShort && <p className="text-sm text-warning">O saldo desta conta vai ficar negativo.</p>}
        </div>
      </div>
    </Modal>
  );
}
