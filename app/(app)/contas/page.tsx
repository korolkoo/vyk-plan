"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Landmark, Pencil, Plus } from "lucide-react";
import { getAccountsAction } from "@/actions/contas";
import { ACCOUNT_TYPES, AccountModal } from "@/components/contas/AccountModal";
import { Button } from "@/components/ui/Button";
import { softenColor } from "@/components/ui/CategoryIcon";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { EntryList } from "@/components/ui/EntryRow";
import { HeroPanel } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { PageHeader, Section } from "@/components/ui/PageHeader";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { getErrorMessage } from "@/utils/errors";
import { isSavingsAccount, sumBalances } from "@/utils/finance";
import type { BankAccountWithBalance } from "@/types/types";

function AccountGroup({
  title,
  accounts,
  onEdit,
}: {
  title: string;
  accounts: BankAccountWithBalance[];
  onEdit: (account: BankAccountWithBalance) => void;
}) {
  if (accounts.length === 0) return null;
  return (
    <Section
      title={title}
      action={
        accounts.length > 1 && (
          <span className="text-sm text-muted tabular">
            <MoneyText cents={sumBalances(accounts)} />
          </span>
        )
      }
    >
      <EntryList>
        {accounts.map((account) => {
          const type = ACCOUNT_TYPES.find((t) => t.type === account.type) ?? ACCOUNT_TYPES[0];
          return (
            <li key={account.id} className="flex items-center">
              <Link
                href={`/financas/historico?conta=${account.id}`}
                className="flex-1 min-w-0 min-h-17 flex items-center gap-3 pl-4 pr-1 py-2.5 hover:bg-background/60 transition-colors"
              >
                <span
                  className="w-10 h-10 shrink-0 rounded-xl border border-border bg-background flex items-center justify-center"
                  style={{ color: softenColor(account.color) }}
                >
                  <type.icon className="w-5 h-5" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium truncate">{account.name}</span>
                  <span className="block text-xs text-muted mt-0.5">{type.label}</span>
                </span>
                <span
                  className={`text-base font-semibold tabular ${account.currentBalanceCents < 0 ? "text-expense" : ""}`}
                >
                  <MoneyText cents={account.currentBalanceCents} />
                </span>
              </Link>
              <button
                type="button"
                onClick={() => onEdit(account)}
                aria-label={`Editar ${account.name}`}
                className="shrink-0 mr-1.5 w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-foreground"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </li>
          );
        })}
      </EntryList>
    </Section>
  );
}

export default function ContasPage() {
  const [accounts, setAccounts] = useState<BankAccountWithBalance[] | null>(null);
  const [modal, setModal] = useState<{ account: BankAccountWithBalance | null } | null>(null);

  const loadAccounts = useCallback(async () => {
    try {
      setAccounts(await getAccountsAction());
    } catch (err: unknown) {
      setAccounts((current) => current ?? []);
      toast.error(getErrorMessage(err, "Não foi possível carregar as contas"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadAccounts();
  }, [loadAccounts]);
  useOnDataRefresh(loadAccounts);

  const edit = (account: BankAccountWithBalance) => setModal({ account });

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader
        title="Contas"
        actions={
          <Button variant="secondary" onClick={() => setModal({ account: null })}>
            <Plus className="w-4 h-4" />
            Nova conta
          </Button>
        }
      />

      {!accounts ? (
        <ListSkeleton rows={4} />
      ) : accounts.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={Landmark}
            title="Nenhuma conta ainda"
            description="Cadastre a conta do banco ou o dinheiro da carteira para o app somar tudo."
            action={<Button onClick={() => setModal({ account: null })}>Cadastrar conta</Button>}
          />
        </div>
      ) : (
        <>
          <HeroPanel>
            <p className="text-sm text-powder">Total nas contas</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight tabular">
              <MoneyText cents={sumBalances(accounts)} className="!text-inherit" />
            </p>
            <p className="mt-1 text-sm text-powder">Toque em uma conta para ver o extrato.</p>
          </HeroPanel>
          <AccountGroup title="Dia a dia" accounts={accounts.filter((a) => !isSavingsAccount(a))} onEdit={edit} />
          <AccountGroup title="Guardado" accounts={accounts.filter(isSavingsAccount)} onEdit={edit} />
        </>
      )}

      <AccountModal
        isOpen={!!modal}
        onClose={() => setModal(null)}
        accountToEdit={modal?.account}
        onSuccess={loadAccounts}
      />
    </div>
  );
}
