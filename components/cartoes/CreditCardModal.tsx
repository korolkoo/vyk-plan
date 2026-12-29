"use client";

import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { createCreditCardAction, updateCreditCardAction } from "@/actions/cartoes";
import { getAccountsAction } from "@/actions/contas";
import { Chip, ChipRow } from "@/components/ui/Chip";
import { ColorPicker } from "@/components/ui/ColorPicker";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { getErrorMessage } from "@/utils/errors";
import type { BankAccountWithBalance, CreditCard } from "@/types/types";

const COLORS = [
  { name: "Azul vyk", hex: "#173B64" },
  { name: "Roxo", hex: "#8A05BE" },
  { name: "Laranja", hex: "#FF7A00" },
  { name: "Grafite", hex: "#1F2937" },
  { name: "Verde", hex: "#059669" },
  { name: "Azul", hex: "#2563EB" },
  { name: "Bordô", hex: "#991B1B" },
  { name: "Dourado", hex: "#D97706" },
];

interface CreditCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  cardToEdit?: CreditCard | null;
  /** Pede a exclusão do cartão em edição */
  onDelete?: () => void;
}

const isValidDay = (text: string) => /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= 31;

export function CreditCardModal({ isOpen, ...props }: CreditCardModalProps) {
  return isOpen ? <CreditCardForm {...props} /> : null;
}

function CreditCardForm({ onClose, onSuccess, cardToEdit, onDelete }: Omit<CreditCardModalProps, "isOpen">) {
  const [name, setName] = useState(cardToEdit?.name ?? "");
  const [limitCents, setLimitCents] = useState(cardToEdit?.limitCents ?? 0);
  const [closingDay, setClosingDay] = useState(cardToEdit ? String(cardToEdit.closingDay) : "");
  const [dueDay, setDueDay] = useState(cardToEdit ? String(cardToEdit.dueDay) : "");
  const [color, setColor] = useState(cardToEdit?.color ?? COLORS[0].hex);
  const [paymentAccountId, setPaymentAccountId] = useState(cardToEdit?.paymentAccountId ?? null);
  const [accounts, setAccounts] = useState<BankAccountWithBalance[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getAccountsAction().then(setAccounts).catch(console.error);
  }, []);

  const canSave = name.trim() !== "" && isValidDay(closingDay) && isValidDay(dueDay);
  const dayError = (text: string) => (text && !isValidDay(text) ? "De 1 a 31" : undefined);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    try {
      setIsSaving(true);
      const data = {
        name: name.trim(),
        limitCents,
        closingDay: Number(closingDay),
        dueDay: Number(dueDay),
        color,
        paymentAccountId,
      };
      if (cardToEdit) await updateCreditCardAction(cardToEdit.id, data);
      else await createCreditCardAction(data);
      toast.success(cardToEdit ? "Alteração salva" : "Cartão criado");
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível salvar. Tente de novo."));
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={cardToEdit ? "Editar cartão" : "Novo cartão"}
      footer={
        <FormFooter
          form="card-form"
          label={cardToEdit ? "Salvar" : "Criar cartão"}
          isLoading={isSaving}
          disabled={!canSave}
          onDelete={cardToEdit ? onDelete : undefined}
        />
      }
    >
      <form id="card-form" onSubmit={handleSubmit} className="space-y-5">
        <Input
          id="card-name"
          label="Nome"
          placeholder="Visa Banrisul, Nubank"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus={!cardToEdit}
        />
        <MoneyInput id="card-limit" label="Limite" cents={limitCents} onChange={setLimitCents} />

        <div className="grid grid-cols-2 gap-3">
          <Input
            id="card-closing-day"
            label="Fecha no dia"
            inputMode="numeric"
            maxLength={2}
            placeholder="20"
            value={closingDay}
            onChange={(e) => setClosingDay(e.target.value.replace(/\D/g, ""))}
            error={dayError(closingDay)}
          />
          <Input
            id="card-due-day"
            label="Vence no dia"
            inputMode="numeric"
            maxLength={2}
            placeholder="27"
            value={dueDay}
            onChange={(e) => setDueDay(e.target.value.replace(/\D/g, ""))}
            error={dayError(dueDay)}
          />
        </div>

        {accounts.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Conta que paga a fatura</p>
            <ChipRow label="Conta que paga a fatura">
              {accounts.map((account) => (
                <Chip
                  key={account.id}
                  selected={paymentAccountId === account.id}
                  onClick={() => setPaymentAccountId(paymentAccountId === account.id ? null : account.id)}
                >
                  {account.name}
                </Chip>
              ))}
            </ChipRow>
          </div>
        )}

        <ColorPicker label="Cor" options={COLORS} value={color} onChange={setColor} />
      </form>
    </Modal>
  );
}
