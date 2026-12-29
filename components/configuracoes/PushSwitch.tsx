"use client";

import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getPushKeyAction } from "@/actions/avisos";
import { Switch } from "@/components/ui/Switch";
import { disablePush, enablePush, getPushState, type PushState } from "@/utils/push-client";

const DESCRIPTIONS: Record<PushState, string> = {
  on: "Todo dia de manhã, se algo vence hoje ou amanhã. Vale só para este aparelho.",
  off: "Todo dia de manhã, se algo vence hoje ou amanhã. Vale só para este aparelho.",
  "needs-install":
    "No iPhone, primeiro coloque o app na tela de início: toque em Compartilhar e em Adicionar à Tela de Início. Depois abra por lá.",
  blocked: "Os avisos do vyk estão bloqueados. Libere nas configurações do aparelho e volte aqui.",
  unsupported: "Este navegador não recebe avisos.",
};

export function PushSwitch() {
  const [state, setState] = useState<PushState | null>(null);
  /** undefined = carregando, null = o servidor ainda não tem as chaves */
  const [publicKey, setPublicKey] = useState<string | null | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getPushKeyAction()
      .catch(() => null)
      .then((key) => {
        setPublicKey(key);
        setState(getPushState());
      });
  }, []);

  const handleChange = async (checked: boolean) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      if (!checked) {
        setState("off");
        await disablePush();
        toast.success("Avisos desligados");
      } else if (publicKey) {
        const next = await enablePush(publicKey);
        setState(next);
        if (next === "on") toast.success("Avisos ligados");
      }
    } catch (err: unknown) {
      console.error(err);
      setState(getPushState());
      toast.error("Não foi possível mudar os avisos. Tente de novo.");
    } finally {
      setIsSaving(false);
    }
  };

  const canChange = state === "on" || (state === "off" && !!publicKey);
  const description =
    state === "off" && publicKey === null
      ? "Falta terminar a configuração no servidor."
      : DESCRIPTIONS[state ?? "off"];

  return (
    <Switch
      label="Avisar de contas a vencer"
      description={description}
      checked={state === "on"}
      onChange={handleChange}
      disabled={!canChange || isSaving}
    />
  );
}
