"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { Landmark, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import { archiveAccountAction, createAccountAction, updateAccountAction } from "@/actions/contas";
import { Chip } from "@/components/ui/Chip";
import { ColorPicker } from "@/components/ui/ColorPicker";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Switch } from "@/components/ui/Switch";
import { getErrorMessage } from "@/utils/errors";
import { formatCurrency } from "@/utils/format";
import type { BankAccountType, BankAccountWithBalance } from "@/types/types";

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  accountToEdit?: BankAccountWithBalance | null;
  onSuccess?: () => void;
}

const COLORS = [
  { name: "Azul vyk", hex: "#173B64" },
  { name: "Roxo", hex: "#8A05BE" },
  { name: "Laranja", hex: "#FF7A00" },
  { name: "Verde", hex: "#2F9E6F" },
  { name: "Azul claro", hex: "#A3C5EB" },
  { name: "Amarelo", hex: "#E8A33D" },
  { name: "Azul", hex: "#005CA9" },
  { name: "Vermelho", hex: "#CC092F" },
];

export const ACCOUNT_TYPES: {
  type: BankAccountType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: "checking", label: "Conta corrente", icon: Landmark },
  { type: "savings", label: "Poupança", icon: PiggyBank },
  { type: "wallet", label: "Dinheiro", icon: Wallet },
  { type: "investment", label: "Investimento", icon: TrendingUp },
];

export function AccountModal({ isOpen, ...props }: AccountModalProps) {
  return isOpen ? <AccountForm {...props} /> : null;
}

function AccountForm({ onClose, accountToEdit, onSuccess }: Omit<AccountModalProps, "isOpen">) {
  const initialCents = accountToEdit?.initialBalanceCents ?? 0;
  const [name, setName] = useState(accountToEdit?.name ?? "");
  const [type, setType] = useState<BankAccountType>(accountToEdit?.type ?? "checking");
  const [cents, setCents] = useState(Math.abs(initialCents));
  const [isNegative, setIsNegative] = useState(initialCents < 0);
  const [color, setColor] = useState(accountToEdit?.color || COLORS[0].hex);
  const [isSaving, setIsSaving] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  const initialBalanceCents = isNegative ? -cents : cents;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      const data = { name: name.trim(), type, initialBalanceCents, color };
      if (accountToEdit) await updateAccountAction(accountToEdit.id, data);
      else await createAccountAction(data);
      toast.success(accountToEdit ? "Alteração salva" : "Conta criada");
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível salvar. Tente de novo."));
      setIsSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!accountToEdit) return;
    try {
      await archiveAccountAction(accountToEdit.id);
      toast.success("Conta arquivada");
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível arquivar. Tente de novo."));
    }
  };

  // O saldo de hoje é o inicial mais tudo que já entrou e saiu
  const helperText = accountToEdit
    ? `Com esse valor, o saldo de hoje fica em ${formatCurrency(
        accountToEdit.currentBalanceCents - accountToEdit.initialBalanceCents + initialBalanceCents
      )}. Compare com o app do banco.`
    : "Quanto tem na conta agora.";

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={accountToEdit ? "Editar conta" : "Nova conta"}
      footer={
        <FormFooter
          form="account-form"
          label={accountToEdit ? "Salvar" : "Criar conta"}
          isLoading={isSaving}
          disabled={!name.trim()}
          onDelete={accountToEdit ? () => setIsArchiving(true) : undefined}
          deleteLabel="Arquivar"
        />
      }
    >
      <form id="account-form" onSubmit={handleSubmit} className="space-y-5">
        <Input
          id="account-name"
          label="Nome"
          placeholder="Banrisul, Nubank, carteira"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus={!accountToEdit}
        />

        <fieldset>
          <legend className="text-sm font-medium mb-1.5">Tipo</legend>
          <div className="grid grid-cols-2 gap-2">
            {ACCOUNT_TYPES.map(({ type: value, label, icon: Icon }) => (
              <Chip key={value} selected={type === value} onClick={() => setType(value)}>
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </Chip>
            ))}
          </div>
        </fieldset>

        <MoneyInput
          id="account-balance"
          label={accountToEdit ? "Saldo inicial" : "Saldo"}
          cents={cents}
          onChange={setCents}
          helperText={helperText}
        />
        {(type === "checking" || isNegative) && (
          <Switch label="Estava no negativo" checked={isNegative} onChange={setIsNegative} />
        )}

        <ColorPicker label="Cor" options={COLORS} value={color} onChange={setColor} />
      </form>

      <ConfirmModal
        isOpen={isArchiving}
        onClose={() => setIsArchiving(false)}
        onConfirm={handleArchive}
        title="Arquivar conta?"
        description={`"${accountToEdit?.name}" deixa de aparecer e de contar no total. Os lançamentos continuam guardados.`}
        confirmText="Arquivar"
        variant="warning"
      />
    </Modal>
  );
}
