"use client";

import React, { useState } from "react";
import toast from "react-hot-toast";
import { createCategoryAction } from "@/actions/categorias";
import { ColorPicker } from "@/components/ui/ColorPicker";
import { FormFooter } from "@/components/ui/FormFooter";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Segmented";
import { getErrorMessage } from "@/utils/errors";
import type { CategoryKind } from "@/types/types";

interface CategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const COLORS = [
  { name: "Verde", hex: "#2F9E6F" },
  { name: "Verde claro", hex: "#4FB38A" },
  { name: "Laranja", hex: "#E8A33D" },
  { name: "Cinza", hex: "#5B7593" },
  { name: "Azul", hex: "#6C8EBF" },
  { name: "Rosa", hex: "#C76BA8" },
  { name: "Vermelho", hex: "#D9534F" },
  { name: "Roxo", hex: "#8A6FD1" },
  { name: "Amarelo", hex: "#FEDE6F" },
  { name: "Azul claro", hex: "#A3C5EB" },
];

export function CategoryModal({ isOpen, ...props }: CategoryModalProps) {
  return isOpen ? <CategoryForm {...props} /> : null;
}

function CategoryForm({ onClose, onSuccess }: Omit<CategoryModalProps, "isOpen">) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CategoryKind>("expense");
  const [color, setColor] = useState(COLORS[0].hex);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      setIsSaving(true);
      await createCategoryAction({ name: name.trim(), kind, color });
      toast.success("Categoria criada");
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, "Não foi possível criar. Tente de novo."));
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Nova categoria"
      footer={<FormFooter form="category-form" label="Criar categoria" isLoading={isSaving} disabled={!name.trim()} />}
    >
      <form id="category-form" onSubmit={handleSubmit} className="space-y-5">
        <Segmented<CategoryKind>
          label="Usada para"
          options={[
            { value: "expense", label: "Gastos" },
            { value: "income", label: "Ganhos" },
          ]}
          value={kind}
          onChange={setKind}
        />
        <Input
          id="category-name"
          label="Nome"
          placeholder="Farmácia, pets, streaming"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <ColorPicker label="Cor" options={COLORS} value={color} onChange={setColor} />
      </form>
    </Modal>
  );
}
