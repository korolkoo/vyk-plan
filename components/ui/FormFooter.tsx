"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import { Button } from "./Button";

export interface FormFooterProps {
  /** id do <form> que o botão envia */
  form: string;
  label: string;
  isLoading?: boolean;
  disabled?: boolean;
  onDelete?: () => void;
  deleteLabel?: string;
}

/** Rodapé dos formulários: excluir à esquerda (quando existe) e salvar ocupando o resto. */
export function FormFooter({ form, label, isLoading, disabled, onDelete, deleteLabel = "Excluir" }: FormFooterProps) {
  return (
    <div className="flex gap-2">
      {onDelete && (
        <Button type="button" variant="danger" size="lg" onClick={onDelete} disabled={isLoading}>
          <Trash2 className="w-4 h-4" />
          <span className="text-sm">{deleteLabel}</span>
        </Button>
      )}
      <Button type="submit" form={form} size="lg" className="flex-1" isLoading={isLoading} disabled={disabled}>
        {label}
      </Button>
    </div>
  );
}
