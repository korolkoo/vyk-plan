"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { CalendarDays, CreditCard, Landmark, Minus, Plus, Target } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CategoryIcon } from "@/components/ui/CategoryIcon";
import { Chip, ChipRow } from "@/components/ui/Chip";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { Switch } from "@/components/ui/Switch";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import { getCreditCardsAction } from "@/actions/cartoes";
import { getCategoriesAction } from "@/actions/categorias";
import { getAccountsAction } from "@/actions/contas";
import { createInstallmentPurchaseAction } from "@/actions/faturas";
import { getGoalsAction, type GoalWithDetails } from "@/actions/metas";
import { createTransactionAction, getEntrySuggestionsAction } from "@/actions/transacoes";
import { addDaysToIsoDate, getLocalTodayDateString } from "@/utils/dates";
import { getErrorMessage } from "@/utils/errors";
import { formatCurrency, formatDate } from "@/utils/format";
import type { EntrySuggestion, EntrySuggestions } from "@/utils/suggestions";
import type {
  BankAccountWithBalance,
  Category,
  CreditCardWithDetails,
  TransactionType,
} from "@/types/types";

interface QuickTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  /** Dia já escolhido, vindo do calendário */
  initialDate?: string | null;
}

interface FormOptions {
  accounts: BankAccountWithBalance[];
  cards: CreditCardWithDetails[];
  categories: Category[];
  goals: GoalWithDetails[];
  suggestions: EntrySuggestions;
}

const NO_SUGGESTIONS: EntrySuggestions = {
  frequent: [],
  categoryUsage: {},
  lastSourceId: { income: null, expense: null },
};

const MAX_INSTALLMENTS = 24;

const TYPE_OPTIONS: { value: TransactionType; label: string }[] = [
  { value: "expense", label: "Gastei" },
  { value: "income", label: "Recebi" },
  { value: "transfer", label: "Transferi" },
];

const SAVE_LABEL: Record<TransactionType, string> = {
  expense: "Salvar gasto",
  income: "Salvar recebimento",
  transfer: "Salvar transferência",
};

export function QuickTransactionModal({ isOpen, ...props }: QuickTransactionModalProps) {
  // Montado só quando abre: cada lançamento começa limpo
  return isOpen ? <QuickTransactionForm {...props} /> : null;
}

function QuickTransactionForm({ onClose, onSuccess, initialDate }: Omit<QuickTransactionModalProps, "isOpen">) {
  const [today] = useState(() => getLocalTodayDateString());
  const yesterday = addDaysToIsoDate(today, -1);

  const [options, setOptions] = useState<FormOptions | null>(null);
  const [type, setType] = useState<TransactionType>("expense");
  const [cents, setCents] = useState(0);
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [destinationId, setDestinationId] = useState<string | null>(null);
  const [date, setDate] = useState(initialDate ?? today);
  const [isPaid, setIsPaid] = useState((initialDate ?? today) <= today);
  const [installments, setInstallments] = useState(1);
  const [goalId, setGoalId] = useState("");
  const [errors, setErrors] = useState<{ amount?: string; description?: string; source?: string }>({});
  const [isSaving, setIsSaving] = useState(false);
  const dateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let isActive = true;
    Promise.all([
      getAccountsAction(),
      getCreditCardsAction(),
      getCategoriesAction(),
      getGoalsAction(),
      // Os atalhos são um extra: sem eles o formulário funciona igual
      getEntrySuggestionsAction().catch(() => NO_SUGGESTIONS),
    ])
      .then(([accounts, cards, categories, goalsResult, suggestions]) => {
        if (!isActive) return;
        setOptions({ accounts, cards, categories, goals: goalsResult.goals ?? [], suggestions });
      })
      .catch((err: unknown) => toast.error(getErrorMessage(err, "Não foi possível carregar suas contas")));
    return () => {
      isActive = false;
    };
  }, []);

  const accounts = options?.accounts ?? [];
  const cards = type === "expense" ? options?.cards ?? [] : [];
  const suggestions = options?.suggestions ?? NO_SUGGESTIONS;

  // Sem escolha, usa a última conta usada; se ela não existir mais, a primeira
  const sourceIds = [...accounts.map((a) => a.id), ...cards.map((c) => c.id)];
  const preferred = [sourceId, type === "transfer" ? null : suggestions.lastSourceId[type]];
  const activeSourceId = preferred.find((id) => id && sourceIds.includes(id)) ?? sourceIds[0] ?? null;
  const activeCard = cards.find((c) => c.id === activeSourceId) ?? null;

  const destinations = accounts.filter((a) => a.id !== activeSourceId);
  const activeDestinationId = destinations.some((a) => a.id === destinationId)
    ? destinationId
    : destinations[0]?.id ?? null;

  const categories = useMemo(() => {
    const usage = options?.suggestions.categoryUsage ?? {};
    return (options?.categories ?? [])
      .filter((c) => c.kind === type)
      .sort((a, b) => (usage[b.id] ?? 0) - (usage[a.id] ?? 0));
  }, [options, type]);

  const category = categories.find((c) => c.id === categoryId) ?? null;
  const shortcuts = suggestions.frequent.filter((s) => s.type === type);
  const isOtherDate = date !== today && date !== yesterday;

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    setCategoryId(null);
    setGoalId("");
    setInstallments(1);
    setErrors({});
  };

  const handleDateChange = (next: string) => {
    if (!next) return;
    setDate(next);
    setIsPaid(next <= today);
  };

  const handleShortcut = (shortcut: EntrySuggestion) => {
    setDescription(shortcut.description);
    setCategoryId(shortcut.categoryId);
    if (shortcut.sourceId) setSourceId(shortcut.sourceId);
    setErrors((current) => ({ ...current, description: undefined }));
  };

  const openDatePicker = () => {
    try {
      dateInputRef.current?.showPicker();
    } catch {
      dateInputRef.current?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!options) return;

    // Quem escolheu a categoria não precisa escrever a descrição
    const finalDescription =
      description.trim() || category?.name || (type === "transfer" ? "Transferência" : "");
    const nextErrors = {
      amount: cents > 0 ? undefined : "Digite o valor",
      description: finalDescription ? undefined : "Escolha uma categoria ou escreva o que foi",
      source: !activeSourceId
        ? "Cadastre uma conta primeiro, na tela Contas"
        : type === "transfer" && !activeDestinationId
          ? "Você precisa de duas contas para transferir"
          : undefined,
    };
    setErrors(nextErrors);
    if (nextErrors.amount) {
      document.getElementById("quick-amount")?.focus();
      return;
    }
    if (nextErrors.description) {
      document.getElementById("quick-description")?.focus();
      return;
    }
    if (nextErrors.source) return;

    try {
      setIsSaving(true);
      if (activeCard) {
        await createInstallmentPurchaseAction({
          creditCardId: activeCard.id,
          description: finalDescription,
          totalAmountCents: cents,
          installmentsCount: installments,
          purchaseDate: date,
          categoryId,
          linkedGoalId: goalId || null,
        });
      } else {
        await createTransactionAction({
          type,
          amountCents: cents,
          description: finalDescription,
          date,
          categoryId: type === "transfer" ? null : categoryId,
          bankAccountId: activeSourceId,
          transferToAccountId: type === "transfer" ? activeDestinationId : null,
          linkedGoalId: type === "expense" ? goalId || null : null,
          status: (type === "transfer" ? date <= today : isPaid) ? "paid" : "pending",
          isForecast: false,
        });
      }
      toast.success(`${finalDescription}, ${formatCurrency(cents)}: anotado`);
      onClose();
      onSuccess?.();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível salvar. Tente de novo."));
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Novo lançamento"
      footer={
        <Button type="submit" form="quick-transaction" size="lg" className="w-full" isLoading={isSaving}>
          {SAVE_LABEL[type]}
          {cents > 0 && <span className="tabular -ml-1.5">de {formatCurrency(cents)}</span>}
        </Button>
      }
    >
      <form id="quick-transaction" onSubmit={handleSubmit} noValidate className="space-y-5">
        <Segmented label="Tipo de lançamento" options={TYPE_OPTIONS} value={type} onChange={handleTypeChange} />

        <MoneyInput
          id="quick-amount"
          label="Valor"
          size="lg"
          cents={cents}
          onChange={(next) => {
            setCents(next);
            setErrors((current) => ({ ...current, amount: undefined }));
          }}
          error={errors.amount}
          autoFocus
        />

        {shortcuts.length > 0 && (
          <fieldset className="space-y-2 min-w-0">
            <legend className="text-sm font-medium">O de sempre</legend>
            <ChipRow label="Lançamentos frequentes">
              {shortcuts.map((s) => (
                <Chip key={s.description} selected={description === s.description} onClick={() => handleShortcut(s)}>
                  {s.description}
                </Chip>
              ))}
            </ChipRow>
          </fieldset>
        )}

        {type !== "transfer" && (
          <fieldset className="space-y-2 min-w-0">
            <legend className="text-sm font-medium">Categoria</legend>
            {options ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {categories.map((c) => {
                  const isSelected = c.id === categoryId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setCategoryId(isSelected ? null : c.id);
                        setErrors((current) => ({ ...current, description: undefined }));
                      }}
                      className={`min-w-0 h-16 px-1 flex flex-col items-center justify-center gap-1.5 rounded-xl border text-xs transition-colors active:scale-[0.98] ${
                        isSelected
                          ? "bg-accent text-accent-foreground border-accent font-semibold"
                          : "bg-background border-border hover:border-ring"
                      }`}
                    >
                      <CategoryIcon icon={c.icon} color={isSelected ? undefined : c.color} className="w-5 h-5" />
                      <span className="w-full truncate text-center">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2" role="status" aria-label="Carregando categorias">
                {Array.from({ length: 6 }, (_, i) => (
                  <span key={i} className="h-16 rounded-xl bg-background animate-pulse" />
                ))}
              </div>
            )}
            {category?.systemKey === "wedding" && (
              <p className="text-xs text-muted">Também entra na reserva do casamento.</p>
            )}
          </fieldset>
        )}

        <Input
          id="quick-description"
          label="Descrição"
          placeholder={category?.name ?? (type === "transfer" ? "Transferência" : "Ex.: padaria")}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            setErrors((current) => ({ ...current, description: undefined }));
          }}
          error={errors.description}
          autoComplete="off"
        />

        <fieldset className="space-y-2 min-w-0">
          <legend className="text-sm font-medium">Quando</legend>
          <div className="flex gap-2">
            <Chip selected={date === today} onClick={() => handleDateChange(today)}>
              Hoje
            </Chip>
            <Chip selected={date === yesterday} onClick={() => handleDateChange(yesterday)}>
              Ontem
            </Chip>
            <span className="relative">
              <Chip selected={isOtherDate} onClick={openDatePicker}>
                <CalendarDays className="w-4 h-4" />
                {isOtherDate ? formatDate(date, { day: "numeric", month: "short", year: undefined }) : "Outro dia"}
              </Chip>
              <input
                ref={dateInputRef}
                type="date"
                value={date}
                onChange={(e) => handleDateChange(e.target.value)}
                tabIndex={-1}
                aria-label="Escolher outro dia"
                className="absolute inset-0 opacity-0 pointer-events-none"
              />
            </span>
          </div>
        </fieldset>

        <fieldset className="space-y-2 min-w-0">
          <legend className="text-sm font-medium">
            {type === "expense" ? "Pago com" : type === "income" ? "Entrou em" : "Saiu de"}
          </legend>
          <ChipRow label="Conta ou cartão">
            {accounts.map((a) => (
              <Chip key={a.id} selected={a.id === activeSourceId} onClick={() => setSourceId(a.id)}>
                <Landmark className="w-4 h-4" style={a.id === activeSourceId ? undefined : { color: a.color }} />
                {a.name}
              </Chip>
            ))}
            {cards.map((c) => (
              <Chip key={c.id} selected={c.id === activeSourceId} onClick={() => setSourceId(c.id)}>
                <CreditCard className="w-4 h-4" style={c.id === activeSourceId ? undefined : { color: c.color }} />
                {c.name}
              </Chip>
            ))}
          </ChipRow>
          {errors.source && <p className="text-sm text-expense">{errors.source}</p>}
        </fieldset>

        {type === "transfer" && destinations.length > 0 && (
          <fieldset className="space-y-2 min-w-0">
            <legend className="text-sm font-medium">Foi para</legend>
            <ChipRow label="Conta de destino">
              {destinations.map((a) => (
                <Chip key={a.id} selected={a.id === activeDestinationId} onClick={() => setDestinationId(a.id)}>
                  <Landmark className="w-4 h-4" style={a.id === activeDestinationId ? undefined : { color: a.color }} />
                  {a.name}
                </Chip>
              ))}
            </ChipRow>
            {date > today && (
              <p className="text-xs text-muted">Fica pendente. Marque como feita em Finanças quando transferir.</p>
            )}
          </fieldset>
        )}

        {activeCard && (
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block text-sm font-medium">Parcelas</span>
              <span className="block text-sm text-muted tabular" aria-live="polite">
                {installments === 1
                  ? "À vista"
                  : cents > 0
                    ? `${installments}x de ${formatCurrency(Math.floor(cents / installments))}`
                    : `${installments}x`}
              </span>
            </span>
            <span className="flex items-center gap-1 rounded-xl border border-border bg-background">
              <button
                type="button"
                aria-label="Menos parcelas"
                disabled={installments <= 1}
                onClick={() => setInstallments((n) => n - 1)}
                className="w-11 h-11 flex items-center justify-center rounded-xl disabled:opacity-40"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-7 text-center text-sm font-semibold tabular">{installments}</span>
              <button
                type="button"
                aria-label="Mais parcelas"
                disabled={installments >= MAX_INSTALLMENTS}
                onClick={() => setInstallments((n) => n + 1)}
                className="w-11 h-11 flex items-center justify-center rounded-xl disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </span>
          </div>
        )}

        {type !== "transfer" && !activeCard && (
          <Switch
            label={type === "income" ? "Já recebi" : "Já paguei"}
            description={isPaid ? "Muda o saldo da conta agora" : "Fica no calendário como pendente"}
            checked={isPaid}
            onChange={setIsPaid}
          />
        )}

        {type === "expense" && !!options?.goals.length && (
          <details className="group">
            <summary className="min-h-11 flex items-center gap-2 text-sm text-muted cursor-pointer list-none">
              <Target className="w-4 h-4" />
              Usar dinheiro guardado em uma meta
            </summary>
            <Select
              id="quick-goal"
              label="Meta"
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              helperText={goalId ? "O valor também sai do que está guardado nessa meta." : undefined}
            >
              <option value="">Nenhuma</option>
              {options.goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({formatCurrency(g.savedCents)} guardados)
                </option>
              ))}
            </Select>
          </details>
        )}
      </form>
    </Modal>
  );
}
