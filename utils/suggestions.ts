// vyk-plan/utils/suggestions.ts
// Atalhos do formulário de lançamento, a partir do que a pessoa já lançou.

export interface SuggestionSource {
  type: string;
  description: string;
  categoryId: string | null;
  bankAccountId: string | null;
  creditCardId: string | null;
  installmentTotal: number | null;
}

export interface EntrySuggestion {
  type: "income" | "expense";
  description: string;
  categoryId: string | null;
  /** Conta ou cartão usado da última vez */
  sourceId: string | null;
}

export interface EntrySuggestions {
  frequent: EntrySuggestion[];
  /** Quantas vezes cada categoria foi usada, para mostrar as preferidas primeiro */
  categoryUsage: Record<string, number>;
  lastSourceId: { income: string | null; expense: string | null };
}

const MAX_PER_TYPE = 6;

/** Recebe os lançamentos do mais novo para o mais antigo. */
export function buildEntrySuggestions(entries: SuggestionSource[]): EntrySuggestions {
  const groups = new Map<string, { suggestion: EntrySuggestion; count: number }>();
  const categoryUsage: Record<string, number> = {};
  const lastSourceId: EntrySuggestions["lastSourceId"] = { income: null, expense: null };

  for (const entry of entries) {
    if (entry.type !== "income" && entry.type !== "expense") continue;
    const sourceId = entry.creditCardId ?? entry.bankAccountId;
    lastSourceId[entry.type] ??= sourceId;
    if (entry.categoryId) {
      categoryUsage[entry.categoryId] = (categoryUsage[entry.categoryId] ?? 0) + 1;
    }
    // Compra parcelada é única: não vira atalho
    if ((entry.installmentTotal ?? 1) > 1) continue;

    const description = entry.description.trim();
    const key = `${entry.type}:${description.toLocaleLowerCase("pt-BR")}`;
    const group = groups.get(key);
    if (group) group.count += 1;
    else {
      groups.set(key, {
        suggestion: { type: entry.type, description, categoryId: entry.categoryId, sourceId },
        count: 1,
      });
    }
  }

  const ranked = [...groups.values()].filter((g) => g.count > 1).sort((a, b) => b.count - a.count);
  const frequent = (["expense", "income"] as const).flatMap((type) =>
    ranked
      .filter((g) => g.suggestion.type === type)
      .slice(0, MAX_PER_TYPE)
      .map((g) => g.suggestion)
  );
  return { frequent, categoryUsage, lastSourceId };
}
