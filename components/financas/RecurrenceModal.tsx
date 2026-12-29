"use client";

import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getCategoriesAction } from "@/actions/categorias";
import { getAccountsAction } from "@/actions/contas";
import { createRecurrenceAction, updateRecurrenceAction } from "@/actions/recorrencias";
import { Chip, ChipRow } from "@/components/ui/Chip";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Segmented } from "@/components/ui/Segmented";
import { Switch } from "@/components/ui/Switch";
import { getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { parseExemptMonths } from "@/utils/recurrences";
import type { BankAccountWithBalance, Category, Recurrence } from "@/types/types";

interface RecurrenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  recurrenceToEdit?: Recurrence | null;
  onSuccess?: () => void;
  onDelete?: () => void;
}

type Mode = "fixed" | "per_day";

const WEEKDAYS = ["Seg", "Ter", "Qua", "Qui", "Sex"];
const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const toggle = (list: number[], value: number) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value].sort((a, b) => a - b);

export function RecurrenceModal({ isOpen, ...props }: RecurrenceModalProps) {
  return isOpen ? <RecurrenceForm {...props} /> : null;
}

function RecurrenceForm({ onClose, recurrenceToEdit: rule, onSuccess, onDelete }: Omit<RecurrenceModalProps, "isOpen">) {
  const [type, setType] = useState<"income" | "expense">(rule?.type ?? "expense");
  const [description, setDescription] = useState(rule?.description ?? "");
  const [mode, setMode] = useState<Mode>(rule?.calculationMode === "per_day" ? "per_day" : "fixed");
  // No modo por dia, o valor é o de cada dia
  const [cents, setCents] = useState(
    (rule?.calculationMode === "per_day" && rule.dailyRateCents) || rule?.amountCents || 0
  );
  const [isFifthBusinessDay, setIsFifthBusinessDay] = useState(rule?.dayOfMonth === 0);
  const [dayOfMonth, setDayOfMonth] = useState(rule?.dayOfMonth ? String(rule.dayOfMonth) : "10");
  const [startDate, setStartDate] = useState(() => rule?.startDate ?? getLocalTodayDateString());
  const [categoryId, setCategoryId] = useState(rule?.categoryId ?? null);
  const [bankAccountId, setBankAccountId] = useState(rule?.bankAccountId ?? null);
  const [weekdays, setWeekdays] = useState(
    () => rule?.applicableDays?.split(",").map(Number) ?? [1, 2, 3, 4]
  );
  const [exemptMonths, setExemptMonths] = useState(() =>
    rule?.calculationMode === "per_day" ? parseExemptMonths(rule.exemptMonths).months : [1, 2]
  );
  const [isBilledNextMonth, setIsBilledNextMonth] = useState(
    rule?.calculationMode === "per_day" ? rule.billingShift === 1 : true
  );
  const [accounts, setAccounts] = useState<BankAccountWithBalance[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const isNew = !rule;
  useEffect(() => {
    Promise.all([getAccountsAction(), getCategoriesAction()])
      .then(([accountList, categoryList]) => {
        setAccounts(accountList);
        setCategories(categoryList);
        if (isNew) setBankAccountId((current) => current ?? accountList[0]?.id ?? null);
      })
      .catch((err: unknown) => toast.error(getErrorMessage(err, "Não foi possível carregar contas e categorias")));
  }, [isNew]);

  const isPerDay = mode === "per_day";
  const usesBusinessDay = !isPerDay && isFifthBusinessDay;
  const isDayValid = usesBusinessDay || (Number(dayOfMonth) >= 1 && Number(dayOfMonth) <= 31);
  const canSave =
    description.trim() !== "" && cents > 0 && isDayValid && !!startDate && (!isPerDay || weekdays.length > 0);

  const handleTypeChange = (next: "income" | "expense") => {
    setType(next);
    setCategoryId(null);
    if (next === "income") setMode("fixed");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    try {
      setIsSaving(true);
      const data = {
        type,
        description: description.trim(),
        amountCents: cents,
        frequency: rule?.frequency ?? ("monthly" as const),
        dayOfMonth: usesBusinessDay ? 0 : Number(dayOfMonth),
        startDate,
        categoryId,
        bankAccountId,
        calculationMode: mode,
        dailyRateCents: isPerDay ? cents : null,
        applicableDays: isPerDay ? weekdays.join(",") : null,
        exemptMonths: isPerDay ? exemptMonths.join(",") : null,
        billingShift: isPerDay && isBilledNextMonth ? 1 : 0,
      };
      if (rule) await updateRecurrenceAction(rule.id, data);
      else await createRecurrenceAction(data);
      toast.success(rule ? "Alteração salva" : "Conta fixa criada");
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
      title={rule ? "Editar conta fixa" : "Nova conta fixa"}
      footer={
        <FormFooter
          form="recurrence-form"
          label={rule ? "Salvar" : "Criar"}
          isLoading={isSaving}
          disabled={!canSave}
          onDelete={rule ? onDelete : undefined}
        />
      }
    >
      <form id="recurrence-form" onSubmit={handleSubmit} className="space-y-5">
        <Segmented
          label="Tipo"
          options={[
            { value: "expense", label: "Eu pago" },
            { value: "income", label: "Eu recebo" },
          ]}
          value={type}
          onChange={handleTypeChange}
        />

        <MoneyInput
          id="recurrence-amount"
          label={isPerDay ? "Valor por dia" : "Valor por mês"}
          size="lg"
          cents={cents}
          onChange={setCents}
        />

        <Input
          id="recurrence-description"
          label="Nome"
          placeholder={type === "income" ? "Salário" : "Aluguel, internet, transporte"}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        {type === "expense" && (
          <Switch
            label="Cobrado por dia de aula"
            description="Para o transporte: conta os dias de aula da Univates, sem feriados."
            checked={isPerDay}
            onChange={(checked) => setMode(checked ? "per_day" : "fixed")}
          />
        )}

        {isPerDay && (
          <div className="space-y-5 border-l-2 border-border pl-4">
            <fieldset>
              <legend className="text-sm font-medium mb-1.5">Dias da semana</legend>
              <div className="grid grid-cols-5 gap-1.5">
                {WEEKDAYS.map((label, i) => (
                  <Chip
                    key={label}
                    selected={weekdays.includes(i + 1)}
                    onClick={() => setWeekdays(toggle(weekdays, i + 1))}
                    className="justify-center px-0"
                  >
                    {label}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-medium mb-1.5">Meses sem cobrança</legend>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                {MONTHS.map((label, i) => (
                  <Chip
                    key={label}
                    selected={exemptMonths.includes(i + 1)}
                    onClick={() => setExemptMonths(toggle(exemptMonths, i + 1))}
                    className="justify-center px-0"
                  >
                    {label}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <Switch
              label="Paga no mês seguinte"
              description="As aulas de outubro são pagas em novembro."
              checked={isBilledNextMonth}
              onChange={setIsBilledNextMonth}
            />
          </div>
        )}

        {!isPerDay && (
          <Switch
            label="No 5º dia útil"
            description="Para salário. Pula fins de semana e feriados."
            checked={isFifthBusinessDay}
            onChange={setIsFifthBusinessDay}
          />
        )}
        {!usesBusinessDay && (
          <Input
            id="recurrence-day"
            label="Dia do mês"
            inputMode="numeric"
            maxLength={2}
            value={dayOfMonth}
            onChange={(e) => setDayOfMonth(e.target.value.replace(/\D/g, ""))}
            error={dayOfMonth && !isDayValid ? "De 1 a 31" : undefined}
          />
        )}

        <div className="space-y-1.5">
          <p className="text-sm font-medium">Categoria</p>
          <ChipRow label="Categoria">
            {categories
              .filter((c) => c.kind === type)
              .map((c) => (
                <Chip
                  key={c.id}
                  selected={categoryId === c.id}
                  onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
                >
                  <CategoryIcon icon={c.icon} color={categoryId === c.id ? undefined : c.color} />
                  {c.name}
                </Chip>
              ))}
          </ChipRow>
        </div>

        <div className="space-y-1.5">
          <p className="text-sm font-medium">{type === "income" ? "Cai na conta" : "Sai da conta"}</p>
          <ChipRow label="Conta">
            {accounts.map((account) => (
              <Chip
                key={account.id}
                selected={bankAccountId === account.id}
                onClick={() => setBankAccountId(bankAccountId === account.id ? null : account.id)}
              >
                {account.name}
              </Chip>
            ))}
          </ChipRow>
        </div>

        <Input
          id="recurrence-start"
          label="Vale a partir de"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
      </form>
    </Modal>
  );
}
