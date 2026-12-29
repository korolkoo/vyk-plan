"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { ChevronRight, CreditCard as CardIcon, Pencil, Plus } from "lucide-react";
import { deleteCreditCardAction, getCreditCardsAction } from "@/actions/cartoes";
import { CreditCardModal } from "@/components/cartoes/CreditCardModal";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { EmptyState, ListSkeleton } from "@/components/ui/EmptyState";
import { HeroPanel, StatRow } from "@/components/ui/HeroPanel";
import { MoneyText } from "@/components/ui/MoneyText";
import { PageHeader } from "@/components/ui/PageHeader";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useOnDataRefresh } from "@/store/useDataRefresh";
import { getErrorMessage } from "@/utils/errors";
import { calculatePercentage, formatDate } from "@/utils/format";
import type { CreditCardWithDetails } from "@/types/types";

const shortDate = (isoDate: string) => formatDate(isoDate, { day: "numeric", month: "short", year: undefined });

function CardPanel({ card, onEdit }: { card: CreditCardWithDetails; onEdit: () => void }) {
  const invoice = card.currentInvoice;
  return (
    <article className="rounded-card border border-border bg-surface overflow-hidden">
      <div className="flex items-center gap-3 pl-4 pr-1.5 pt-2">
        <span className="w-1 h-8 rounded-full shrink-0" style={{ backgroundColor: card.color }} aria-hidden="true" />
        <h2 className="flex-1 min-w-0 truncate font-semibold">{card.name}</h2>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Editar ${card.name}`}
          className="w-11 h-11 flex items-center justify-center rounded-xl text-muted hover:text-foreground"
        >
          <Pencil className="w-4 h-4" />
        </button>
      </div>

      <Link
        href={`/cartoes/${card.id}`}
        className="flex items-center gap-3 px-4 py-3 hover:bg-background/60 transition-colors"
      >
        <span className="flex-1 min-w-0">
          <span className="block text-sm text-muted">A pagar</span>
          <span className="block text-2xl font-semibold tabular mt-0.5">
            <MoneyText cents={card.dueCents} />
          </span>
          <span className="block text-sm text-muted mt-0.5">
            {invoice
              ? `Fecha ${shortDate(invoice.closingDate)}, vence ${shortDate(invoice.dueDate)}`
              : `Fecha dia ${card.closingDay}, vence dia ${card.dueDay}`}
          </span>
        </span>
        <ChevronRight className="w-4 h-4 text-muted" />
      </Link>

      {card.limitCents > 0 && (
        <div className="px-4 pb-4 pt-3 border-t border-border">
          <ProgressBar
            value={calculatePercentage(card.usedLimitCents, card.limitCents)}
            size="sm"
            color="powder"
            aria-label="Limite usado"
          />
          <p className="mt-2 flex justify-between gap-3 text-xs text-muted">
            <span>
              <MoneyText cents={card.availableLimitCents} className="text-foreground font-medium" /> livres
            </span>
            <span>
              limite de <MoneyText cents={card.limitCents} />
            </span>
          </p>
        </div>
      )}
    </article>
  );
}

export default function CartoesPage() {
  const [cards, setCards] = useState<CreditCardWithDetails[] | null>(null);
  const [modal, setModal] = useState<{ card: CreditCardWithDetails | null } | null>(null);
  const [cardToDelete, setCardToDelete] = useState<CreditCardWithDetails | null>(null);
  const sumLimits = (field: "limitCents" | "usedLimitCents" | "availableLimitCents") =>
    (cards ?? []).reduce((sum, card) => sum + card[field], 0);

  const loadCards = useCallback(async () => {
    try {
      setCards(await getCreditCardsAction());
    } catch (err: unknown) {
      setCards((current) => current ?? []);
      toast.error(getErrorMessage(err, "Não foi possível carregar os cartões"));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- só altera o estado depois da resposta do servidor
    void loadCards();
  }, [loadCards]);
  useOnDataRefresh(loadCards);

  const handleDelete = async () => {
    if (!cardToDelete) return;
    try {
      await deleteCreditCardAction(cardToDelete.id);
      toast.success("Cartão excluído");
      await loadCards();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível excluir. Tente de novo."));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cartões"
        actions={
          <Button variant="secondary" onClick={() => setModal({ card: null })}>
            <Plus className="w-4 h-4" />
            Novo cartão
          </Button>
        }
      />

      {!cards ? (
        <ListSkeleton rows={4} />
      ) : cards.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={CardIcon}
            title="Nenhum cartão ainda"
            description="Cadastre o cartão para acompanhar a fatura e as compras parceladas."
            action={<Button onClick={() => setModal({ card: null })}>Cadastrar cartão</Button>}
          />
        </div>
      ) : (
        <>
          {cards.length > 1 && (
            <HeroPanel>
              <p className="text-sm text-powder">A pagar em todos os cartões</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight tabular">
                <MoneyText cents={cards.reduce((sum, c) => sum + c.dueCents, 0)} className="!text-inherit" />
              </p>
            </HeroPanel>
          )}
          {cards.length > 1 && (
            <StatRow
              items={[
                { label: "Limite total", value: <MoneyText cents={sumLimits("limitCents")} /> },
                { label: "Usado", value: <MoneyText cents={sumLimits("usedLimitCents")} /> },
                { label: "Livre", value: <MoneyText cents={sumLimits("availableLimitCents")} />, tone: "income" },
              ]}
            />
          )}
          <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-2 gap-4 items-start">
            {cards.map((card) => (
              <CardPanel key={card.id} card={card} onEdit={() => setModal({ card })} />
            ))}
          </div>
        </>
      )}

      <CreditCardModal
        isOpen={!!modal}
        onClose={() => setModal(null)}
        onSuccess={loadCards}
        cardToEdit={modal?.card}
        onDelete={() => {
          setCardToDelete(modal?.card ?? null);
          setModal(null);
        }}
      />

      <ConfirmModal
        isOpen={!!cardToDelete}
        onClose={() => setCardToDelete(null)}
        onConfirm={handleDelete}
        title="Excluir cartão?"
        description={`"${cardToDelete?.name}" e todas as faturas dele são apagados. Não dá para desfazer.`}
        confirmText="Excluir"
      />
    </div>
  );
}
