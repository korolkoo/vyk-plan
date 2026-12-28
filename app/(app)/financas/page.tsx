"use client";

import React, { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { formatDateShort } from "@/utils/format";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MoneyText } from "@/components/ui/MoneyText";
import { QuickTransactionModal } from "@/components/financas/QuickTransactionModal";
import { ChooseAccountModal } from "@/components/financas/ChooseAccountModal";
import { SalaryRecordModal } from "@/components/financas/SalaryRecordModal";
import { SpendingAnalyticsView } from "@/components/financas/SpendingAnalyticsView";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { getLocalCurrentMonthString } from "@/utils/dates";
import { getCashFlowTotals } from "@/utils/finance";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import {
  getTransactionsAction,
  toggleTransactionStatusAction,
  deleteTransactionAction,
} from "@/actions/transacoes";
import { generateForecastsAction } from "@/actions/recorrencias";
import { getCategoriesAction } from "@/actions/categorias";
import { getAccountsAction } from "@/actions/contas";
import { getCreditCardsAction } from "@/actions/cartoes";
import {
  getSalaryRecordsAction,
  deleteSalaryRecordAction,
} from "@/actions/salarios";
import type {
  BankAccountWithBalance,
  Category,
  CreditCardWithDetails,
  SalaryRecord,
  Transaction,
} from "@/types/types";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CreditCard as CreditCardIcon,
  Landmark,
  Pencil,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  CheckCircle2,
  Clock,
} from "lucide-react";

export default function FinancasPage() {
  const [currentMonth, setCurrentMonth] = useState<string>("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<BankAccountWithBalance[]>([]);
  const [creditCards, setCreditCards] = useState<CreditCardWithDetails[]>([]);
  const [salaryRecords, setSalaryRecords] = useState<SalaryRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "pending">("all");
  const [activeTab, setActiveTab] = useState<"extrato" | "relatorios">("extrato");
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSalaryModalOpen, setIsSalaryModalOpen] = useState(false);
  const [salaryToEdit, setSalaryToEdit] = useState<SalaryRecord | null>(null);
  const [salaryToDelete, setSalaryToDelete] = useState<SalaryRecord | null>(null);

  // Inicializa mês atual (YYYY-MM) no cliente rigorosamente no fuso de Brasília
  useEffect(() => {
    setCurrentMonth(getLocalCurrentMonthString());
  }, []);

  const loadData = useCallback(async () => {
    if (!currentMonth) return;
    try {
      setIsLoading(true);
      // Assegura geração automática de previsões em segundo plano
      await generateForecastsAction(currentMonth).catch(console.error);

      const [txList, catList, accList, cardList, salList] = await Promise.all([
        getTransactionsAction({ month: currentMonth }),
        getCategoriesAction(),
        getAccountsAction(),
        getCreditCardsAction(),
        getSalaryRecordsAction(),
      ]);
      setTransactions(txList);
      setCategories(catList);
      setAccounts(accList);
      setCreditCards(cardList);
      setSalaryRecords(salList);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao carregar dados";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [currentMonth]);

  const handleConfirmDeleteSalary = async () => {
    if (!salaryToDelete) return;
    try {
      await deleteSalaryRecordAction(salaryToDelete.id);
      toast.success("Registro salarial excluído!");
      setSalaryToDelete(null);
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao excluir registro";
      toast.error(msg);
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  useOnDataRefresh(loadData);

  // Navegação entre meses
  const handlePrevMonth = () => {
    if (!currentMonth) return;
    const [y, m] = currentMonth.split("-").map(Number);
    const date = new Date(y, m - 2, 1);
    const newY = date.getFullYear();
    const newM = String(date.getMonth() + 1).padStart(2, "0");
    setCurrentMonth(`${newY}-${newM}`);
  };

  const handleNextMonth = () => {
    if (!currentMonth) return;
    const [y, m] = currentMonth.split("-").map(Number);
    const date = new Date(y, m, 1);
    const newY = date.getFullYear();
    const newM = String(date.getMonth() + 1).padStart(2, "0");
    setCurrentMonth(`${newY}-${newM}`);
  };

  // Alterna status pago/pendente
  const [transactionWithoutAccount, setTransactionWithoutAccount] = useState<{
    id: string;
    description: string;
  } | null>(null);

  const handleToggleStatus = async (id: string) => {
    try {
      const res = await toggleTransactionStatusAction(id);
      if (res.needsAccount) {
        setTransactionWithoutAccount(transactions.find((t) => t.id === id) ?? null);
        return;
      }
      toast.success(
        res.newStatus === "paid" ? "Marcado como pago!" : "Marcado como pendente!"
      );
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao atualizar status";
      toast.error(msg);
    }
  };

  const [transactionToDelete, setTransactionToDelete] = useState<{
    id: string;
    description: string;
  } | null>(null);

  // Excluir lançamento via modal in-app
  const handleConfirmDelete = async () => {
    if (!transactionToDelete) return;
    try {
      await deleteTransactionAction(transactionToDelete.id);
      toast.success("Lançamento excluído!");
      setTransactionToDelete(null);
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erro ao excluir lançamento";
      toast.error(msg);
    }
  };

  // Nome formatado do mês (Ex: Outubro de 2026)
  const monthLabel = React.useMemo(() => {
    if (!currentMonth) return "";
    const [y, m] = currentMonth.split("-").map(Number);
    const date = new Date(y, m - 1, 1);
    const str = date.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    return str.charAt(0).toUpperCase() + str.slice(1);
  }, [currentMonth]);

  // Filtro de transações por status
  const filteredTransactions = transactions.filter((tx) => {
    if (statusFilter === "paid") return tx.status === "paid";
    if (statusFilter === "pending") return tx.status === "pending";
    return true;
  });

  // Totais do mês
  const { incomePaidCents: totalIncomeCents, expensePaidCents: totalExpenseCents } =
    getCashFlowTotals(transactions);

  const monthBalanceCents = totalIncomeCents - totalExpenseCents;

  const getCategory = (id: string | null) => categories.find((c) => c.id === id);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header com Navegação de Mês e Ações */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl text-foreground font-display font-black tracking-tight">
            Finanças
          </h1>
          <p className="text-sm text-muted mt-1">
            Lançamentos, controle de despesas e evolução da renda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor de Mês */}
          <div className="flex items-center bg-surface border border-border rounded-xl px-2 py-1 shadow-xs">
            <button
              onClick={handlePrevMonth}
              className="p-1 hover:bg-background rounded-lg text-muted hover:text-foreground transition-colors"
              title="Mês anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-foreground px-3 min-w-[140px] text-center">
              {monthLabel || "Carregando..."}
            </span>
            <button
              onClick={handleNextMonth}
              className="p-1 hover:bg-background rounded-lg text-muted hover:text-foreground transition-colors"
              title="Próximo mês"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Link Destacado para Recorrências */}
          <Link href="/financas/recorrencias">
            <Button
              variant="outline"
              size="sm"
              className="border-navy/30 dark:border-naples/30 bg-surface hover:bg-surface/80"
              title="Gerenciar despesas e receitas fixas recorrentes (Salário, Aluguel...)"
            >
              <CalendarClock className="w-3.5 h-3.5 text-navy dark:text-naples mr-1.5" />
              <span>Contas Fixas & Recorrências</span>
            </Button>
          </Link>

          {/* Botão Novo Lançamento */}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsModalOpen(true)}
          >
            <Plus className="w-4 h-4" />
            Novo Lançamento
          </Button>
        </div>
      </header>

      {/* Seletor de Abas (Extrato vs Relatórios/Gastos) */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        <button
          onClick={() => setActiveTab("extrato")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "extrato"
              ? "bg-navy text-aurora dark:bg-naples dark:text-navy shadow-xs"
              : "text-muted hover:text-foreground hover:bg-surface"
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Lançamentos & Extrato</span>
        </button>

        <button
          onClick={() => setActiveTab("relatorios")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
            activeTab === "relatorios"
              ? "bg-navy text-aurora dark:bg-naples dark:text-navy shadow-xs"
              : "text-muted hover:text-foreground hover:bg-surface"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Análise & Inteligência de Gastos</span>
          <Badge variant="neutral" size="sm" className="hidden sm:inline-flex text-[10px]">
            Novo
          </Badge>
        </button>
      </div>

      {activeTab === "relatorios" ? (
        <SpendingAnalyticsView />
      ) : (
        <>
      {/* Cards de Resumo do Mês */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-surface border border-border shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Receitas Pagas</span>
            <div className="w-7 h-7 rounded-full bg-income/10 text-income flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-extrabold tabular text-income mt-2">
            <MoneyText cents={totalIncomeCents} prefix="+" />
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Despesas Pagas</span>
            <div className="w-7 h-7 rounded-full bg-expense/10 text-expense flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-extrabold tabular text-foreground mt-2">
            <MoneyText cents={totalExpenseCents} prefix="-" />
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">Balanço do Mês</span>
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center ${
                monthBalanceCents >= 0
                  ? "bg-income/10 text-income"
                  : "bg-expense/10 text-expense"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p
            className={`text-xl font-extrabold tabular mt-2 ${
              monthBalanceCents >= 0 ? "text-income" : "text-expense"
            }`}
          >
            <MoneyText
              cents={monthBalanceCents}
              prefix={monthBalanceCents > 0 ? "+" : ""}
            />
          </p>
        </div>
      </div>

      {/* Card em Destaque: Contas Fixas e Recorrências */}
      <Card className="border-navy/20 dark:border-naples/30 bg-gradient-to-r from-surface via-surface to-accent/10">
        <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-navy/10 text-navy dark:bg-naples/20 dark:text-naples flex items-center justify-center shrink-0 shadow-2xs">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-foreground">
                  Contas Fixas & Recorrências Mensais
                </h3>
                <Badge variant="forecast" size="sm">
                  5º dia útil / Fixos
                </Badge>
              </div>
              <p className="text-xs text-muted mt-0.5 max-w-xl">
                Seu salário CLT (5º dia útil), aluguel, condomínio, internet e assinaturas mensais são projetados automaticamente no calendário e finanças.
              </p>
            </div>
          </div>

          <Link href="/financas/recorrencias" className="shrink-0 self-start sm:self-auto">
            <Button variant="primary" size="sm">
              <CalendarClock className="w-3.5 h-3.5 mr-1.5" />
              Configurar Recorrências
            </Button>
          </Link>
        </CardContent>
      </Card>


      {/* Card de Evolução Salarial / Histórico de Renda */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-navy dark:text-naples" />
              <CardTitle>Histórico e Evolução Salarial</CardTitle>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              {salaryRecords.length > 0 && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-income/10 text-income border border-income/20">
                  Renda Atual:{" "}
                  <MoneyText
                    cents={
                      salaryRecords.find((r) => r.endDate === null)?.amountCents ||
                      salaryRecords[salaryRecords.length - 1]?.amountCents ||
                      0
                    }
                  />
                </span>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSalaryToEdit(null);
                  setIsSalaryModalOpen(true);
                }}
                className="text-xs h-8"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Adicionar Cargo
              </Button>
            </div>
          </div>
          <CardDescription>
            Acompanhe o crescimento da sua renda profissional ao longo do tempo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {salaryRecords.length === 0 ? (
            <div className="text-center py-7 px-4 rounded-xl border border-dashed border-border/80 bg-background/50">
              <div className="w-10 h-10 rounded-full bg-navy/10 text-navy dark:bg-naples/20 dark:text-naples flex items-center justify-center mx-auto mb-2">
                <Briefcase className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">Nenhum histórico salarial cadastrado</p>
              <p className="text-xs text-muted max-w-sm mx-auto mt-1 mb-3">
                Cadastre seus empregos e promoções para acompanhar sua evolução de renda.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setSalaryToEdit(null);
                  setIsSalaryModalOpen(true);
                }}
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Cadastrar Primeiro Cargo
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {salaryRecords.map((rec) => {
                const isCurrent = rec.endDate === null;

                return (
                  <div
                    key={rec.id}
                    className={`p-4 rounded-xl border transition-all relative group ${
                      isCurrent
                        ? "bg-accent/10 border-accent/40 shadow-2xs"
                        : "bg-surface/50 border-border/60"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-muted truncate max-w-[130px]">
                        {rec.company}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant={isCurrent ? "success" : "neutral"} size="sm">
                          {isCurrent ? "Atual" : "Anterior"}
                        </Badge>
                        <button
                          onClick={() => {
                            setSalaryToEdit(rec);
                            setIsSalaryModalOpen(true);
                          }}
                          className="opacity-70 sm:opacity-0 group-hover:opacity-100 p-1 text-muted hover:text-foreground hover:bg-background rounded transition-all"
                          title="Editar cargo"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setSalaryToDelete(rec)}
                          className="opacity-70 sm:opacity-0 group-hover:opacity-100 p-1 text-muted hover:text-expense hover:bg-expense/10 rounded transition-all"
                          title="Excluir cargo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm font-bold text-foreground">{rec.title}</p>
                    <p className="text-xl font-extrabold tabular text-navy dark:text-aurora mt-1">
                      <MoneyText cents={rec.amountCents} />
                    </p>

                    <p className="text-[11px] text-muted mt-2">
                      {rec.startDate.split("-")[0]} -{" "}
                      {rec.endDate ? rec.endDate.split("-")[0] : "Presente"}
                    </p>
                    {rec.notes && (
                      <p className="text-[11px] text-muted/80 mt-1 italic">
                        {rec.notes}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Histórico de Transações do Mês */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>Lançamentos de {monthLabel}</CardTitle>
              <CardDescription>
                {filteredTransactions.length} movimentação(ões) encontrada(s)
              </CardDescription>
            </div>

            {/* Filtros de Status */}
            <div className="flex items-center gap-1 p-1 bg-background rounded-xl border border-border text-xs">
              <button
                onClick={() => setStatusFilter("all")}
                className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                  statusFilter === "all"
                    ? "bg-surface text-foreground shadow-2xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Todos
              </button>
              <button
                onClick={() => setStatusFilter("paid")}
                className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                  statusFilter === "paid"
                    ? "bg-income/15 text-income shadow-2xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Pagos
              </button>
              <button
                onClick={() => setStatusFilter("pending")}
                className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                  statusFilter === "pending"
                    ? "bg-warning/15 text-warning shadow-2xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Pendentes
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-muted">
              Carregando lançamentos...
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted">
              Nenhum lançamento encontrado em {monthLabel}.
              <div className="mt-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsModalOpen(true)}
                >
                  <Plus className="w-4 h-4" /> Criar Lançamento
                </Button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {filteredTransactions.map((tx) => {
                const category = getCategory(tx.categoryId);
                const isIncome = tx.type === "income";
                const isTransfer = tx.type === "transfer";
                const isPaid = tx.status === "paid";
                const bankAccount = tx.bankAccountId ? accounts.find((a) => a.id === tx.bankAccountId) : null;
                const creditCard = tx.creditCardId ? creditCards.find((c) => c.id === tx.creditCardId) : null;
                const transferTo = tx.transferToAccountId ? accounts.find((a) => a.id === tx.transferToAccountId) : null;

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-4 sm:px-6 hover:bg-surface/50 transition-colors group"
                  >
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          isIncome
                            ? "bg-income/10 text-income"
                            : isTransfer
                            ? "bg-powder/30 text-navy dark:text-powder"
                            : "bg-expense/10 text-expense"
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="w-5 h-5" />
                        ) : isTransfer ? (
                          <ArrowLeftRight className="w-5 h-5" />
                        ) : (
                          <ArrowUpRight className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {tx.description}
                          </p>
                          {tx.installmentNumber && (
                            <span className="text-[11px] font-medium text-muted bg-border/40 px-1.5 py-0.5 rounded-md">
                              {tx.installmentNumber}/{tx.installmentTotal}
                            </span>
                          )}
                          {tx.isForecast && (
                            <Badge variant="forecast" size="sm">
                              Previsto
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted mt-0.5 flex-wrap">
                          <span>{formatDateShort(tx.date)}</span>
                          <span>·</span>
                          <span>
                            {category ? category.name : isTransfer ? "Transferência" : "Sem categoria"}
                            {category?.systemKey === "wedding" && " 💍"}
                          </span>

                          {isTransfer && bankAccount && transferTo && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-foreground/90">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: bankAccount.color }} />
                                <span>{bankAccount.name}</span>
                                <span className="text-muted text-[10px]">➔</span>
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: transferTo.color }} />
                                <span>{transferTo.name}</span>
                              </span>
                            </>
                          )}

                          {!isTransfer && bankAccount && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-foreground/90">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: bankAccount.color }} />
                                <span>{bankAccount.name}</span>
                              </span>
                            </>
                          )}

                          {!isTransfer && creditCard && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-foreground/90">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: creditCard.color }} />
                                <span>{creditCard.name}</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-right">
                      <div>
                        <p
                          className={`text-sm font-semibold tabular ${
                            isIncome ? "text-income" : "text-foreground"
                          }`}
                        >
                          <MoneyText
                            cents={tx.amountCents}
                            prefix={isIncome ? "+" : isTransfer ? "" : "-"}
                          />
                        </p>

                        <button
                          onClick={() => handleToggleStatus(tx.id)}
                          className="mt-1 inline-flex items-center gap-1 hover:opacity-80 transition-opacity"
                          title="Clique para alternar status"
                        >
                          <Badge
                            variant={isPaid ? "success" : "warning"}
                            size="sm"
                          >
                            {isPaid ? (
                              <CheckCircle2 className="w-3 h-3 mr-0.5" />
                            ) : (
                              <Clock className="w-3 h-3 mr-0.5" />
                            )}
                            {isPaid ? "Pago" : "Pendente"}
                          </Badge>
                        </button>
                      </div>

                      {/* Botão de Excluir */}
                      <button
                        onClick={() => setTransactionToDelete({ id: tx.id, description: tx.description })}
                        className="opacity-70 sm:opacity-0 group-hover:opacity-100 p-1.5 text-muted hover:text-expense hover:bg-expense/10 rounded-lg transition-all"
                        title="Excluir lançamento"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      </>
      )}

      {/* Modal de Lançamento Rápido */}
      <QuickTransactionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={loadData}
      />

      {/* Modal de Salário e Histórico Profissional */}
      <SalaryRecordModal
        isOpen={isSalaryModalOpen}
        onClose={() => {
          setIsSalaryModalOpen(false);
          setSalaryToEdit(null);
        }}
        onSuccess={loadData}
        recordToEdit={salaryToEdit}
      />

      {transactionWithoutAccount && (
        <ChooseAccountModal
          transaction={transactionWithoutAccount}
          onClose={() => setTransactionWithoutAccount(null)}
          onSuccess={loadData}
        />
      )}

      {/* Modal In-App de Confirmação de Exclusão de Transação */}
      {transactionToDelete && (
        <ConfirmModal
          isOpen={!!transactionToDelete}
          onClose={() => setTransactionToDelete(null)}
          onConfirm={handleConfirmDelete}
          title="Excluir Lançamento"
          description={`Deseja realmente remover o lançamento "${transactionToDelete.description}"? Esta ação não pode ser desfeita.`}
          confirmText="Excluir"
          cancelText="Cancelar"
          variant="danger"
        />
      )}

      {/* Modal In-App de Confirmação de Exclusão de Registro Salarial */}
      {salaryToDelete && (
        <ConfirmModal
          isOpen={!!salaryToDelete}
          onClose={() => setSalaryToDelete(null)}
          onConfirm={handleConfirmDeleteSalary}
          title="Excluir Cargo do Histórico"
          description={`Deseja remover "${salaryToDelete.title}" na empresa "${salaryToDelete.company}" do seu histórico de remuneração?`}
          confirmText="Excluir Cargo"
          cancelText="Cancelar"
          variant="danger"
        />
      )}
    </div>
  );
}
