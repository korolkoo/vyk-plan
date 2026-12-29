"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartNoAxesColumn } from "lucide-react";
import { getSpendingAnalyticsAction, type SpendingAnalytics } from "@/actions/relatorios";
import { CategoryIcon, softenColor } from "@/components/ui/CategoryIcon";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { StatRow } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { Section } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { usePrivacyStore } from "@/store/usePrivacyStore";
import { getErrorMessage } from "@/utils/errors";
import { formatCurrency } from "@/utils/format";

type Horizon = "6" | "12" | "24";

const HORIZONS: { value: Horizon; label: string }[] = [
  { value: "6", label: "6 meses" },
  { value: "12", label: "1 ano" },
  { value: "24", label: "2 anos" },
];

const AXIS = { stroke: "var(--muted)", fontSize: 11, tickLine: false, axisLine: false } as const;

function formatAxis(cents: number): string {
  const value = cents / 100;
  return Math.abs(value) >= 1000
    ? `${(value / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`
    : value.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}

function ChartTooltip({ title, rows }: { title: string; rows: { label: string; cents: number; color?: string }[] }) {
  return (
    <div className="px-3 py-2.5 rounded-xl bg-background border border-border text-xs space-y-1.5">
      <p className="font-semibold">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-muted">
            {row.color && <span className="w-2 h-2 rounded-full" style={{ backgroundColor: row.color }} />}
            {row.label}
          </span>
          <span className="font-medium tabular">{formatCurrency(row.cents)}</span>
        </p>
      ))}
    </div>
  );
}

/** Pizza dos gastos por categoria. A lista logo abaixo repete nomes e valores. */
function CategoryPie({ items }: { items: SpendingAnalytics["categoryBreakdown"] }) {
  return (
    <div className="h-52" role="img" aria-label="Gráfico de pizza dos gastos por categoria">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={items}
            dataKey="totalCents"
            nameKey="categoryName"
            innerRadius="58%"
            outerRadius="92%"
            stroke="var(--background)"
            strokeWidth={2}
          >
            {items.map((item) => (
              <Cell key={item.categoryId} fill={softenColor(item.categoryColor)} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const item = payload[0].payload as (typeof items)[number];
              return (
                <div className="px-3 py-2.5 rounded-xl bg-background border border-border text-xs space-y-1">
                  <p className="font-semibold">{item.categoryName}</p>
                  <p className="text-sm font-semibold">
                    <MoneyText cents={item.totalCents} />
                  </p>
                  <p className="text-muted">
                    {item.percentage}% do total, {item.transactionCount}{" "}
                    {item.transactionCount === 1 ? "lançamento" : "lançamentos"}
                  </p>
                </div>
              );
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barra horizontal com nome e valor. O tamanho compara com o maior da lista. */
function RankedBars({
  items,
}: {
  items: { key: string; name: string; cents: number; percentage: number; icon?: React.ReactNode }[];
}) {
  const max = Math.max(...items.map((i) => i.cents), 1);
  return (
    <ul className="rounded-card border border-border bg-surface p-4 space-y-4">
      {items.map((item) => (
        <li key={item.key}>
          <div className="flex items-center gap-2 text-sm">
            {item.icon}
            <span className="flex-1 min-w-0 truncate">{item.name}</span>
            <span className="font-semibold tabular">
              <MoneyText cents={item.cents} />
            </span>
            <span className="w-9 text-right text-xs text-muted tabular">{item.percentage}%</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-border/40">
            <div
              className="h-full rounded-full bg-[var(--chart-in)]"
              style={{ width: `${Math.max(2, (item.cents / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SpendingAnalyticsView({ month }: { month: string }) {
  const { isPrivate } = usePrivacyStore();
  const [analytics, setAnalytics] = useState<SpendingAnalytics | null>(null);
  const [hasError, setHasError] = useState(false);
  const [horizon, setHorizon] = useState<Horizon>("6");

  const requestRef = useRef(0);
  const loadAnalytics = useCallback(async () => {
    const request = ++requestRef.current;
    try {
      const data = await getSpendingAnalyticsAction(month);
      if (request !== requestRef.current) return;
      setAnalytics(data);
      setHasError(false);
    } catch (err: unknown) {
      if (request !== requestRef.current) return;
      setHasError(true);
      toast.error(getErrorMessage(err, "Não foi possível carregar os relatórios"));
    }
  }, [month]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadAnalytics();
  }, [loadAnalytics]);
  useOnDataRefresh(loadAnalytics);

  if (!analytics) {
    return hasError ? (
      <EmptyState icon={ChartNoAxesColumn} title="Não foi possível carregar os relatórios" />
    ) : (
      <ListSkeleton rows={5} />
    );
  }

  const { projection, categoryBreakdown, topMerchants, monthlyTrends } = analytics;
  const points = { "6": projection.points6m, "12": projection.points12m, "24": projection.points24m }[horizon];
  const summary = { "6": projection.summary6m, "12": projection.summary12m, "24": projection.summary24m }[horizon];
  const lastPoint = points[points.length - 1];

  return (
    <div className={`space-y-6 transition-opacity ${analytics.selectedMonth !== month ? "opacity-60" : ""}`}>
      <StatRow
        items={[
          { label: "Recebeu", value: <MoneyText cents={analytics.totalIncomeCents} />, tone: "income" },
          { label: "Gastou", value: <MoneyText cents={analytics.totalExpenseCents} /> },
          {
            label: analytics.netCents >= 0 ? "Sobrou" : "Passou",
            value: <MoneyText cents={Math.abs(analytics.netCents)} />,
            tone: analytics.netCents >= 0 ? "income" : "expense",
          },
        ]}
      />
      <p className="!mt-2 text-xs text-muted">
        Aqui a compra no cartão conta no dia em que foi feita, não no pagamento da fatura.
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 gap-6 items-start">
        <Section title="Para onde foi">
          {categoryBreakdown.length === 0 ? (
            <div className="rounded-card border border-border bg-surface">
              <EmptyState icon={ChartNoAxesColumn} title="Nenhum gasto neste mês" />
            </div>
          ) : (
            <>
              <CategoryPie items={categoryBreakdown} />
              <RankedBars
                items={categoryBreakdown.map((c) => ({
                  key: c.categoryId,
                  name: c.categoryName,
                  cents: c.totalCents,
                  percentage: c.percentage,
                  icon: <CategoryIcon icon={c.categoryIcon} color={c.categoryColor} />,
                }))}
              />
            </>
          )}
        </Section>

        {topMerchants.length > 0 && (
          <Section title="Onde mais gastou">
            <RankedBars
              items={topMerchants.map((m, index) => ({
                key: m.name + index,
                name: m.transactionCount > 1 ? `${m.name} (${m.transactionCount} vezes)` : m.name,
                cents: m.totalCents,
                percentage: m.percentage,
              }))}
            />
          </Section>
        )}

        <Section title="Últimos 6 meses">
          <div className="rounded-card border border-border bg-surface p-4">
            <div className="flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-in)]" /> Recebido
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-out)]" /> Gasto
              </span>
            </div>
            <div className="h-52 mt-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrends} margin={{ top: 4, right: 0, left: 0, bottom: 0 }} barGap={2} barCategoryGap="28%">
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" {...AXIS} dy={6} />
                  <YAxis {...AXIS} width={54} tickCount={4} tickFormatter={formatAxis} hide={isPrivate} />
                  {!isPrivate && (
                    <Tooltip
                      cursor={{ fill: "var(--border)", opacity: 0.25 }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const data = payload[0].payload as SpendingAnalytics["monthlyTrends"][number];
                        return (
                          <ChartTooltip
                            title={data.label}
                            rows={[
                              { label: "Recebido", cents: data.incomeCents, color: "var(--chart-in)" },
                              { label: "Gasto", cents: data.expenseCents, color: "var(--chart-out)" },
                              { label: "Diferença", cents: data.netCents },
                            ]}
                          />
                        );
                      }}
                    />
                  )}
                  <Bar dataKey="incomeCents" name="Recebido" fill="var(--chart-in)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="expenseCents" name="Gasto" fill="var(--chart-out)" radius={[4, 4, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Section>

        <Section title="Se continuar assim">
          <div className="rounded-card border border-border bg-surface p-4 space-y-4">
            <Segmented label="Período da previsão" options={HORIZONS} value={horizon} onChange={setHorizon} />
            <p className="text-sm text-muted">
              {lastPoint ? `Saldo estimado em ${lastPoint.label}` : "Saldo estimado"}
              <span
                className={`block text-2xl font-semibold tabular ${
                  summary.finalBalanceCents < 0 ? "text-expense" : "text-foreground"
                }`}
              >
                <MoneyText cents={summary.finalBalanceCents} />
              </span>
              Hoje você tem <MoneyText cents={projection.currentBalanceCents} />.
            </p>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Vai entrar</dt>
                <dd className="font-medium tabular text-income">
                  <MoneyText cents={summary.totalIncomeCents} className="!text-inherit" />
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Vai sair</dt>
                <dd className="font-medium tabular">
                  <MoneyText cents={summary.totalExpenseCents} className="!text-inherit" />
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{summary.totalNetCents >= 0 ? "Vai sobrar" : "Vai faltar"}</dt>
                <dd className={`font-medium tabular ${summary.totalNetCents >= 0 ? "text-income" : "text-expense"}`}>
                  <MoneyText cents={Math.abs(summary.totalNetCents)} className="!text-inherit" />
                </dd>
              </div>
            </dl>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={points} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" {...AXIS} dy={6} minTickGap={24} />
                  <YAxis {...AXIS} width={54} tickCount={4} tickFormatter={formatAxis} hide={isPrivate} />
                  <ReferenceLine y={0} stroke="var(--muted)" />
                  {!isPrivate && (
                    <Tooltip
                      cursor={{ stroke: "var(--muted)" }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const data = payload[0].payload as (typeof points)[number];
                        return (
                          <ChartTooltip
                            title={data.label}
                            rows={[
                              { label: "Entra", cents: data.projectedIncomeCents },
                              { label: "Sai", cents: data.projectedExpenseCents },
                              { label: "Saldo", cents: data.accumulatedBalanceCents, color: "var(--chart-in)" },
                            ]}
                          />
                        );
                      }}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="accumulatedBalanceCents"
                    name="Saldo"
                    stroke="var(--chart-in)"
                    strokeWidth={2}
                    fill="var(--chart-in)"
                    fillOpacity={0.12}
                    activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="text-xs text-muted">
              Estimativa com base nas contas fixas e na média dos últimos meses.
            </p>
          </div>
        </Section>
      </div>
    </div>
  );
}
