"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Segmented";
import { Select } from "@/components/ui/Select";
import { DEFAULT_FILTERS, type HistoryFilters, type HistoryPeriod } from "@/utils/history";
import type { HistoryData } from "@/types/types";

export const PERIODS: { value: HistoryPeriod; label: string }[] = [
  { value: "30d", label: "30 dias" },
  { value: "90d", label: "90 dias" },
  { value: "year", label: "Este ano" },
  { value: "all", label: "Desde o início" },
  { value: "custom", label: "Escolher datas" },
];

interface HistoryFiltersSheetProps {
  filters: HistoryFilters;
  data: HistoryData;
  onApply: (filters: HistoryFilters) => void;
  onClose: () => void;
}

export function HistoryFiltersSheet({ filters, data, onApply, onClose }: HistoryFiltersSheetProps) {
  const [draft, setDraft] = useState(filters);
  const update = (changes: Partial<HistoryFilters>) => setDraft((current) => ({ ...current, ...changes }));
  const isRangeInvalid = draft.period === "custom" && !!draft.from && !!draft.to && draft.to < draft.from;

  const apply = (next: HistoryFilters) => {
    onApply(next);
    onClose();
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Filtros"
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            size="lg"
            onClick={() => apply({ ...DEFAULT_FILTERS, search: draft.search, kind: draft.kind })}
          >
            Limpar
          </Button>
          <Button size="lg" disabled={isRangeInvalid} onClick={() => apply(draft)}>
            Aplicar
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <fieldset>
          <legend className="text-sm font-medium mb-1.5">Período</legend>
          <div className="flex flex-wrap gap-2">
            {PERIODS.map((p) => (
              <Chip key={p.value} selected={draft.period === p.value} onClick={() => update({ period: p.value })}>
                {p.label}
              </Chip>
            ))}
          </div>
        </fieldset>
        {draft.period === "custom" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              id="history-from"
              label="De"
              type="date"
              value={draft.from}
              onChange={(e) => update({ from: e.target.value })}
            />
            <Input
              id="history-to"
              label="Até"
              type="date"
              value={draft.to}
              onChange={(e) => update({ to: e.target.value })}
              error={isRangeInvalid ? "Precisa ser depois da data inicial" : undefined}
            />
          </div>
        )}

        <Select
          id="history-origin"
          label="Conta ou cartão"
          value={draft.origin}
          onChange={(e) => update({ origin: e.target.value })}
        >
          <option value="">Todos</option>
          <optgroup label="Contas">
            {data.accounts.map((a) => (
              <option key={a.id} value={`account:${a.id}`}>
                {a.name}
                {a.archived ? " (arquivada)" : ""}
              </option>
            ))}
          </optgroup>
          {data.cards.length > 0 && (
            <optgroup label="Cartões">
              {data.cards.map((c) => (
                <option key={c.id} value={`card:${c.id}`}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          )}
        </Select>

        <Select
          id="history-category"
          label="Categoria"
          value={draft.categoryId}
          onChange={(e) => update({ categoryId: e.target.value })}
        >
          <option value="">Todas</option>
          {data.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>

        <div className="space-y-1.5">
          <p className="text-sm font-medium">Situação</p>
          <Segmented<HistoryFilters["status"]>
            label="Situação"
            options={[
              { value: "all", label: "Todas" },
              { value: "paid", label: "Pagas" },
              { value: "pending", label: "Pendentes" },
            ]}
            value={draft.status}
            onChange={(status) => update({ status })}
          />
        </div>
      </div>
    </Modal>
  );
}
