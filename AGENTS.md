# VYK Plan — Documento de Contexto (Handoff para IAs)

> **LEIA ANTES DE QUALQUER AÇÃO.** Este arquivo é a fonte da verdade do projeto.
> Atualize a seção **Status Atual** e o **Changelog** ao final de cada etapa concluída.

Última atualização: 2026-12-28 — Nova interface em todo o site, com foco no celular, e histórico detalhado de movimentações.


---

## 1. Visão do Produto

Software minimalista de controle financeiro pessoal + planejamento de casamento.
Usuários: **apenas 2** — Yuri e Vithória. Sem cadastro público.

| Ambiente | Visibilidade | Conteúdo |
|---|---|---|
| **Individual** | Só o dono vê | Contas, cartões/faturas, lançamentos, recorrências, metas, calendário |
| **Compartilhado** | Ambos leem e editam | Planejamento do Casamento |

Uso intenso em **mobile E desktop** — ambos devem funcionar perfeitamente.

---

## 2. Regras de Trabalho com a IA

- Trabalhar em **etapas**: plano → aprovação do usuário ("Pode seguir") → **um arquivo/componente por vez**.
- **Exceção à regra global de monorepo:** neste projeto a IA **PODE** mexer em tudo
  (front, banco, Server Actions, auth). Autorizado pelo usuário em 2026-10-22.
- Todo dado consumido deve ter `interface` TypeScript em `types/` refletida em `mocks/`.
- Next.js **App Router** estrito. Diferenciar Server Components e `"use client"`.
- Idioma da UI e das rotas: **português**.
- Gerar/atualizar este `.md` frequentemente.

---

## 3. Stack (decidida)

| Camada | Escolha | Motivo |
|---|---|---|
| Framework | Next.js 16 (App Router) + TypeScript | Mesmo do WFX |
| Estilo | Tailwind CSS **v4** (config CSS-first via `@theme`) | Evitar mistura v3/v4 que existe no WFX |
| Banco | **Neon** (PostgreSQL serverless) | Grátis, Postgres = padrão enterprise, integra com Vercel |
| ORM | **Drizzle ORM** + drizzle-kit (migrations) | Leve, SQL-like, tipagem forte, serverless-friendly |
| Auth | **Better Auth** (email + senha, `disableSignUp`) | Caseiro; 2 usuários criados via seed |
| Estado UI | Zustand (`store/`) | Mesmo do WFX |
| Ícones | lucide-react | Mesmo do WFX |
| Toasts | react-hot-toast | Mesmo do WFX |
| Tema | next-themes (claro/escuro) | Mesmo do WFX |
| Deploy | Vercel | Mesmo do WFX |

Convenções de dados:
- Dinheiro sempre em **centavos (integer)**. Nunca float.
- Fuso: `America/Sao_Paulo`. Datas de competência como `date` (sem hora).
- Isolamento: **toda query individual filtra por `userId` no servidor** (nunca confiar no cliente).

---

## 4. Identidade Visual

- Logo: texto `vyk` minúsculo, fonte **League Spartan**, cor Navy Blue.
- League Spartan: **só logo e H1**. Restante da UI: **Inter**.
- Minimalista, muito respiro.

| Token | Cor | Uso |
|---|---|---|
| `aurora` | `#F6F9FE` | Fundo |
| `navy` | `#173B64` | Texto / logo |
| `powder` | `#A3C5EB` | Detalhes, bordas, estados |
| `naples` | `#FEDE6F` | CTAs / destaques / botão "+" |
| `alice` | `#FFFAA4` | Cards |

Modo escuro (V1): definido em `app/globals.css`.

**Regra de uso de cores nos componentes:** usar SEMPRE os tokens semânticos
(`bg-background`, `bg-surface`, `bg-card`, `text-foreground`, `text-muted`, `border-border`,
`bg-accent`/`text-accent-foreground`, `ring`). Eles trocam sozinhos no `.dark`.
Cores da marca (`bg-navy`, `bg-naples`...) só para casos fixos (logo, ilustrações).
Fontes: `font-sans` (Inter, padrão) e `font-display` (League Spartan — logo/H1; `h1` já aplica).

### Notas técnicas do setup (Next 16.4)
- `next.config.ts` veio com **`cacheComponents: true`** e `partialPrefetching: true` (padrão do template).
  ⚠️ Com Cache Components, acessar dados dinâmicos (`cookies()`, `headers()`, sessão, queries)
  fora de `<Suspense>` gera erro de build. Envolver partes dinâmicas em `<Suspense>`
  ou usar `"use cache"` onde fizer sentido.
- Tailwind v4 roda via loader `@tailwindcss/turbopack` configurado em `next.config.ts`
  (não há `postcss.config`). Dark mode por classe: `@custom-variant dark` no `globals.css`.
- Projeto criado com `create-next-app --no-src-dir`, alias `@/*`.

---

## 5. Arquitetura de Pastas (padrão herdado do WFX)

Referência analisada: `korolkoo/WFX---Website` (app/, components/, lib/, store/, types/, utils/, middleware.ts).
Melhorias aplicadas: `proxy.ts` (substitui `middleware.ts` no Next 16), cliente de banco único, pasta `mocks/`.

```
vyk-plan/
├── app/
│   ├── (auth)/login/page.tsx
│   ├── (app)/                      # layout com sidebar (desktop) / bottom-nav (mobile) + FAB "+"
│   │   ├── layout.tsx
│   │   ├── page.tsx                # Dashboard pessoal
│   │   ├── financas/               # lançamentos do mês
│   │   │   ├── historico/          # todas as movimentações, com filtros
│   │   │   └── recorrencias/
│   │   ├── contas/
│   │   ├── cartoes/[id]/           # faturas do cartão
│   │   ├── calendario/
│   │   ├── metas/
│   │   ├── casamento/
│   │   │   └── itens/[id]/
│   │   └── configuracoes/          # categorias, perfil, tema
│   ├── api/auth/[...all]/route.ts  # handler do Better Auth (única rota de API)
│   ├── layout.tsx
│   ├── providers.tsx
│   └── globals.css                 # tokens @theme
├── actions/                        # Server Actions por domínio
├── components/
│   ├── ui/                         # PageHeader, HeroPanel, EntryRow, Modal, FormFooter...
│   ├── layout/                     # Sidebar, BottomNav, Fab, Logo
│   ├── financas/
│   ├── cartoes/
│   ├── calendario/
│   └── casamento/
├── lib/
│   ├── db/{index.ts, schema.ts}
│   └── auth.ts
├── mocks/
├── store/
├── types/types.ts
├── utils/                          # formatCurrency, datas, cálculo de fatura
├── drizzle/                        # migrations geradas
├── scripts/seed.ts                 # cria Yuri e Vithória + categorias padrão
└── proxy.ts                        # proteção de rotas
```

---

## 6. Escopo V1

### Individual
- **Contas** (corrente, poupança, carteira, investimento) com saldo.
- **Cartões de crédito** com dia de fechamento/vencimento, **faturas** e **compras parceladas** (ex.: 3/10).
- **Lançamentos**: receita, despesa, transferência. Status **pago / pendente**.
- **Categorias**: padrões do sistema + criadas pelo usuário.
- **Recorrências**: geram lançamentos **previstos** que o usuário confirma.
- **Metas** pessoais com progresso.
- **Calendário** mensal com vencimentos, lançamentos e faturas.
- **Dashboard**: saldo do mês, próximas contas, faturas abertas, metas.
- **Botão flutuante "+"** (naples) para lançamento rápido em qualquer tela.
- **Modo escuro**.

### Compartilhado — Casamento
- Configuração preenchível: data do casamento e orçamento total (opcionais).
- **Contador regressivo** até a data.
- **Itens** (buffet, fotógrafo...): fornecedor, contato, valor total, data, status
  (orçando / fechado / pago), observações, **parcelas com vencimento**.
- **Reserva** (cofrinho): aportes ao fundo do casamento.
- Painel: total da reserva, total pago/destinado, total restante,
  **barra de progresso do dinheiro** e **previsão de quitação**.
- Sem histórico de alterações e sem atribuição de autor.
- No individual, o dinheiro destinado aparece só como categoria "Casamento" (não o item).

### V2+ (backlog)
- **Open Finance** no lugar da captura por notificação (ideia guardada em 2026-12-28, sem data):
  - Hoje a captura só entende o Banrisul e depende do MacroDroid no Android.
  - Opção estudada: Pluggy Passport, gratuito para uso pessoal (até 5 conexões por titular), com os principais bancos.
    Guia: https://docs.pluggy.ai/en/docs/guides/meu-pluggy-personal-use
  - Começar com uma pessoa só. Tudo entra como "a confirmar" (`source = 'auto'`), sem duplicar o que foi lançado à mão.
  - A confirmar antes: de quanto em quanto tempo atualiza e se traz a poupança. Usar `/v2/transactions`.
- Relatórios/gráficos, comparação mês a mês.
- Importar extrato (OFX/CSV), anexos de comprovante/contrato.

---

## 7. Modelagem de Dados (rascunho — aguardando aprovação)

Individual (todas com `userId`):
- `users` — gerenciada pelo Better Auth (+ sessions, accounts, verifications).
- `bank_accounts` — name, type, initialBalanceCents, color, archived.
- `credit_cards` — name, limitCents, closingDay, dueDay, color, paymentAccountId.
- `card_invoices` — creditCardId, referenceMonth (YYYY-MM), closingDate, dueDate, status (open|closed|paid).
- `categories` — userId **nullable** (null = padrão do sistema), name, kind (income|expense), icon, color.
- `transactions` — type (income|expense|transfer), amountCents, description, date, status (pending|paid),
  isForecast, categoryId, bankAccountId?, creditCardId?, invoiceId?, transferToAccountId?,
  installmentGroupId?, installmentNumber?, installmentTotal?, recurrenceId?, source, notes.
- `recurrences` — template do lançamento, frequency, dayOfMonth, startDate, endDate?, active.
- `goals` / `goal_contributions`.

Compartilhado (sem `userId`):
- `wedding_settings` — linha única: weddingDate?, totalBudgetCents?.
- `wedding_items` — name, supplier, contact, totalCents, eventDate?, status, notes.
- `wedding_installments` — itemId, amountCents, dueDate, paidAt?.
- `wedding_fund_entries` — amountCents, date, note, linkedTransactionId?.

Previsão de quitação (padrão) = (total restante − reserva) ÷ média mensal de aportes dos últimos 3 meses.
Modo simulação: usuário escolhe base "mês atual", "mês passado" ou valor X digitado → recalcula a data prevista.

Decisões de regra (2026-10-22 e 2026-10-24):
- Lançamento individual com categoria "Casamento" **cria aporte automático** em `wedding_fund_entries`
  (via `linkedTransactionId`; editar/excluir o lançamento reflete no aporte).
- `isForecast` (previsto, gerado por recorrência, não confirmado) é **separado** de `status` (pending|paid).
- **PWA na V1** (manifest + ícones + instalável), entregue na Fase 10.
- **Calendário (Fase 7)**: Os dias de **fechamento** e de **vencimento** de cada cartão de crédito ativo devem aparecer explicitamente na grade mensal de cada mês.
- **Faturas do Cartão (`/cartoes/[id]`)**: A ordenação das abas de competência é cronológica crescente (mês corrente/mais próximo na esquerda, meses futuros mais distantes na direita).

---

## 8. Roadmap

| Fase | Entrega | Status |
|---|---|---|
| 0 | Setup: create-next-app, deps, Tailwind v4 + tokens, fontes, pastas | ✅ Concluída |
| 1 | Design system (ui/) + shell (sidebar/bottom-nav/FAB/tema) com mocks | ✅ Concluída |
| 2 | Neon + Drizzle schema + migrations + seed + Better Auth + proxy.ts + login | ✅ Concluída |
| 3 | Contas e Categorias (CRUD com Server Actions e Neon) | ✅ Concluída |
| 4 | Lançamentos + Recorrências (previstos) | ✅ Concluída |
| 5 | Cartões, Faturas e Parcelamento | ✅ Concluída |
| 6 | Dashboard conectado | ✅ Concluída |
| 7 | Calendário conectado | ✅ Concluída |
| 8 | Metas conectadas | ✅ Concluída |
| 9 | Casamento (itens, parcelas, reserva, progresso, previsão, contador) | ✅ Concluída |
| 10 | Polimento, responsividade, PWA, deploy Vercel | ✅ Concluída |

---

## 9. Status Atual

- [x] Escopo e stack definidos com o usuário.
- [x] Análise do repositório WFX concluída.
- [x] Usuário aprovou plano e respondeu perguntas (ver decisões na seção 7).
- [x] Fase 1 — Design System, Shell e Rotas com Mocks concluídos (build OK).
- [x] Fase 2 — Neon + Drizzle + Better Auth concluída (build e migrations OK).
- [x] Fase 3 — Contas e Categorias CRUD concluída (build, Server Actions e testes em navegador OK).
- [x] Fase 4 — Lançamentos + Recorrências concluída (build, Server Actions, testes em navegador e Neon OK).
- [x] Fase 5 — Cartões, Faturas e Parcelamento concluída (build, Server Actions, testes em navegador e Neon OK).
- [x] Fase 6 — Dashboard conectado concluída (build, Server Actions, testes em navegador e Neon OK).
- [x] Fase 7 — Calendário conectado concluída (build, Server Actions, testes em navegador e Neon OK).
- [x] Fase 8 — Metas conectadas concluída (build, Server Actions, testes em navegador e Neon OK).
- [x] Fase 9 — Casamento & Empresa VYK conectados concluída (build, Server Actions, testes em navegador e Neon OK).
- [x] Fase 10 — Polimento, responsividade, PWA, deploy Vercel concluída.
  - Manifest PWA autogerado via Next.js Metadata Route (`app/manifest.ts`), ícone SVG de marca e meta tags de web app para iOS/Android.
  - Otimizações de viewport responsivo para mobile (Bottom Navigation bar, Floating Action Button central e gaveta de navegação "Mais").
  - Testes em navegadores em resoluções desktop e mobile (iPhone 375x812) concluídos.
  - Build de produção Next.js 16.4.2 com Turbopack, Cache Components e PPR 100% aprovado com 16 rotas.

- [x] Refinamentos de UX & Negócio (2026-10-25):
  - **Substituição Global de `window.confirm` por `ConfirmModal` in-app**: criado componente unificado `ConfirmModal.tsx` e integrado em 100% das telas do sistema (Finanças, Calendário, Cartões, Contas, Metas, Casamento, Empresa e Configurações), garantindo visual profissional e eliminando bloqueios de diálogos nativos em navegadores e PWAs.
  - **Calendário Acadêmico Univates & Feriados para Transporte Ortolan**: algoritmo `countAcademicDaysInMonth` em `utils/dates.ts` baseado nos documentos oficiais da Univates, descontando feriados nacionais, estaduais do RS, Carnaval, Corpus Christi, recesso escolar de Outubro/Dia do Professor (12 e 13/Out) e limites de início/término de semestres letivos. Cálculo 100% exato: Outubro = 15 dias (R$ 675,00 pagos em 10/Nov), Novembro = 16 dias (R$ 720,00 pagos em 10/Dez) e Dezembro = 11 dias (R$ 495,00 pagos em 10/Jan).
  - Recorrência "Transporte Ortolan" (Yuri e Vithória): cálculo de diárias por dias da semana (Segunda a Quinta, R$ 45,00/dia ajustável), faturamento deslocado para o dia 10 do mês seguinte (dias de Outubro pagos em 10 de Novembro) e isenção de pagamento nos meses de Janeiro e Fevereiro.
  - Edição inline de valores e descrições no Calendário (`DayInteractiveModal`): botão de lápis para despesas e receitas agendadas, permitindo alterar o valor do mês (ex.: por recesso ou faltas) com persistência imediata no Neon PostgreSQL.
  - Salário no 5º dia útil do mês (CLT) com cálculo dinâmico de dias úteis e feriados nacionais (`utils/dates.ts`).
  - Ocultar/exibir itens liquidados no calendário (`hidePaid` com toggle e persistência visual).
  - Saldo Realmente Livre no Dashboard: dedução segmentada de Metas & Futuro (provisões como Faculdade em 6 meses), Casamento, Faturas abertas de cartões atrelados e contas pendentes, com tags detalhadas.
  - Edição de configurações da Empresa VYK (data prevista de lançamento e meta de capital) via modal e botão "Ajustar".
  - Limpeza do botão manual de "Previsões" e destaque proeminente para "Contas Fixas & Recorrências Mensais".
  - **Sessão Real de Usuário & Botão Logout Global**:
    - Substituído `mockCurrentUser` fixo no `Sidebar.tsx` e `BottomNav.tsx` por `useSession()` do Better Auth, exibindo dinamicamente o nome, email e avatar do usuário logado (Yuri ou Vithória).
    - Adicionado botão de logout (`LogOut`) acessível no Sidebar, no BottomNav (gaveta mobile) e na página `/configuracoes`.
    - Rota `/manifest.webmanifest` liberada no `proxy.ts` para instalação de PWA em dispositivos móveis.
  - **Histórico e Evolução Salarial Individual (Neon PostgreSQL)**:
    - Criado `actions/salarios.ts` com CRUD completo na tabela `salary_records`, filtrado estritamente por `userId`.
    - Criado `components/financas/SalaryRecordModal.tsx` com suporte a cadastro, edição inline e exclusão de cargos com `ConfirmModal`.
    - Eliminado o mock estático: Yuri e Vithória possuem históricos salariais 100% isolados e privados.
  - **Identificação Visual de Bancos e Cartões nos Extratos**:
    - Dashboard (`page.tsx`) e Finanças (`financas/page.tsx`) agora exibem badge com a cor e o nome da conta bancária de origem/destino ou do cartão de crédito em cada movimentação.
  - **Calendário em Destaque no Celular & Otimização Mobile**:
    - No `BottomNav.tsx`, o botão **Calendário** substituiu o botão do Casamento na barra inferior fixa de 5 abas, garantindo acesso com 1 toque no celular.
    - O módulo do Casamento foi integrado à gaveta "Mais" com seu selo de destaque "2 noivos".
    - Grade do calendário ajustada para telas mobile com células de `min-h-[64px]`, cabeçalho com iniciais dos dias (`D, S, T, Q, Q, S, S`) e dots coloridos com efeito luminoso para cada categoria de evento.

- [x] Correção de valores e segurança (2026-12-28, branch `fix/valores-e-seguranca`): ver Changelog.
  Testado com `npm test` e com as Server Actions em um Postgres temporário. Conferido também no navegador (celular) com uma cópia local dos dados, sem gravar no banco.
- [x] Nova UI/UX em todas as telas, com foco no celular, logo nova e cores da marca (2026-12-28, branch `feat/nova-ui-calendario`).
  Conferida no navegador com dados inventados: celular (375 e 360 px), computador, claro, escuro, valores escondidos e os dois usuários.
- [x] Histórico detalhado em `/financas/historico`, com transferências entre contas e extrato por conta.

### Interface (direção escolhida pelo usuário em 2026-12-28)
- Evolução do app atual: cartões, azul da marca, barra inferior com "+" no centro. Cantos discretos (`rounded-xl`, `rounded-card`).
  Sem cortes diagonais, sem formas muito redondas e sem cara de modelo pronto.
- **Primeiro o celular**: toque de no mínimo 44 px, sem rolagem lateral em 360 px, formulários em folha (`Modal`) com botão fixo no rodapé.
- **Textos**: frases curtas e comuns, sem termos técnicos, sem palavras em maiúsculas e sem emoji. Erro: "Não foi possível… Tente de novo.".
- **Peças de `components/ui/`**: `PageHeader` + `Section`, `HeroPanel` (um por tela) + `StatRow` (`note` explica o que entra na conta),
  `EntryList` + `EntryRow`, `Segmented`, `Chip`, `MoneyInput`, `Select`, `Switch`, `ColorPicker`, `FormFooter`, `FundEntrySheet`, `EmptyState` + `ListSkeleton`.
- Todo valor na tela usa `MoneyText`, para o "esconder valores" funcionar. Menus: `components/layout/navigation.ts`.
- Páginas que leem a data de hoje ficam dentro de `<Suspense>` (exigência do Cache Components).
- **"Falta pagar"** difere por tela e isso está escrito nela: o Início soma as faturas dos cartões; o Calendário soma as parcelas do casamento.

### Histórico (`utils/history.ts`, `actions/historico.ts`)
- Transferência com data futura fica pendente e é marcada como feita em Finanças.
- Transferência é uma linha só ("De X para Y"). Com uma conta escolhida, vira entrada ou saída e cada dia mostra o saldo, para comparar com o app do banco.
- Compra no cartão não aparece no extrato da conta: o que sai da conta é o pagamento da fatura.
- Vai até hoje; o filtro "Pendentes" inclui o que ainda vai vencer.

### Regras de cálculo (fonte única: `utils/finance.ts`)
- **Banco** (saldo, "Despesas pagas"): a compra no cartão só conta quando a fatura é paga.
- **Consumo** (relatórios): conta a compra na data dela e ignora o pagamento da fatura.
- **Fatura atual**: definida pela data de fechamento, nunca por "a primeira aberta".
- **A pagar do cartão**: fatura atual + atrasadas, menos o que já foi pago. Parcelas futuras só ocupam limite.
- Valores digitados passam sempre por `parseMoneyToCents` (`utils/money.ts`); datas de hoje por `getLocalTodayDateString`.
- `recurrences.exemptMonths` aceita `1` (todo janeiro) e `2026-12` (previsão excluída só naquele mês).
- Telas que mostram valores usam `useOnDataRefresh` para atualizar após o botão "+".

### Reserva do casamento (decisão de 2026-12-28)
- O dinheiro fica na poupança de cada um. A reserva só marca que uma porcentagem dessas poupanças é do casamento.
- Cada pessoa desconta do "livre" a sua parte, proporcional às próprias poupanças/investimentos (`getWeddingShareCents`).
- As parcelas do casamento saem da reserva: parcela paga diminui a reserva e não muda o percentual garantido.

### Avisos no celular (`lib/push.ts`, `lib/reminders.ts`, `utils/reminders.ts`)
- `vercel.json` chama `/api/cron/avisos` às 8h de Brasília. A rota gera as previsões do mês antes, senão a conta do dia 1º não avisaria.
- Um aviso por dia, juntando hoje e amanhã. A captura do Banrisul também avisa na hora.
- Precisa da tabela `push_subscriptions` (`scripts/avisos.sql`) e de `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `CRON_SECRET`. Sem isso, o resto do app funciona igual.
- Cada aparelho liga em Configurações. Sair da conta desliga. O iPhone exige o app na tela de início.
- `web-push` 4 não tem exportação padrão: importar pelos nomes. Os tipos não acusam o erro.

### Banco de dados
- **Nunca** testar no banco real. Só abrir o app já grava (previsões no calendário e em Finanças, faturas em Cartões).
- Antes de publicar mudanças que gravam dados, criar uma branch de backup no Neon.

### Perguntas pendentes
- Nenhuma no momento.

---

## 10. Changelog

- **2026-12-28** — Ícone do atalho com a logo centralizada pelo peso visual (a perna do "y" empurrava o resto para cima). Endereços com `?v=2`.
- **2026-12-28** — Avisos no celular:
  - **Contas a vencer**: aviso diário com contas, faturas e parcelas do casamento, mesmo com o app fechado. Liga em Configurações.
  - **Lembrete da tela de início** agora inclui as faturas de cartão, que ficavam de fora.
  - A tela de início não pede mais permissão de notificação sozinha ao abrir.
  - **Banco**: tabela nova `push_subscriptions`. Nada muda nas que já existem.

- **2026-12-28** — Conferência com a versão antiga e README:
  - Comparadas todas as telas antigas com as novas. Nenhuma função tinha saído, mas algumas informações sim, e voltaram: lista de cartões e metas
    no "Livre para gastar", limite somado dos cartões, datas da fatura, pizza de categorias, totais da previsão, "Previsto", totais do casamento e da empresa.
  - **Transferência com data futura** entrava no saldo na hora. Agora fica pendente até ser marcada como feita.
  - **README** reescrito em português simples, com logo, telas (dados inventados, em `docs/`) e glossário.

- **2026-12-28** — Nova interface e histórico detalhado:
  - **Todas as telas e formulários** refeitos com as mesmas peças, logo nova e cores da marca. Calendário com totais do mês, toque no dia e gesto para trocar de mês.
  - **Lançamento rápido**: gasto, ganho ou transferência, com atalhos dos lançamentos frequentes.
  - **Histórico** (`/financas/historico`): busca, filtros, detalhe de cada movimentação e extrato por conta com saldo por dia. Também abre pela tela Contas.
  - **Casamento**: a previsão usava "data do casamento menos 2 meses"; agora usa a média guardada nos últimos 3 meses.
  - **Removidos** por falta de uso: `DayInteractiveModal`, `Badge` e `Card`. Nenhuma mudança no banco de dados.

- **2026-12-28** — Valores que não fechavam com o banco e segurança:
  - **Digitação**: `12.50` virava R$ 1.250,00. Ponto e vírgula agora funcionam em todos os formulários.
  - **Cartões**: compras contavam duas vezes (compra + fatura), a fatura "atual" podia ser a errada e era possível pagar em dobro. Excluir um pagamento reabre a fatura.
  - **Recorrências**: valor editado e previsão excluída não voltam mais; previsões não duplicam.
  - **Calendário**: parcela do casamento era marcada ao contrário; total do mês não repete compra, fatura e pagamento.
  - **Casamento e metas**: aporte vinculado a lançamento não é mais descontado duas vezes; compra no cartão paga com meta desconta da meta.
  - **Captura Banrisul**: "vithoria" sem acento encontra a Vithória, usuário desconhecido retorna erro, e notificação repetida é ignorada. Lançamento reconhecido entra no saldo na hora.
  - **Contas fixas sem conta bancária**: marcar como pago não mudava nenhum saldo. Agora o app pergunta a conta e guarda na recorrência.
  - **Previsões antigas**: navegar por meses passados não cria mais contas atrasadas.
  - **Datas**: após as 21h o app já considerava o dia seguinte em várias telas.
  - **Seed**: não apaga mais usuários nem tem senha padrão. Só cria quem falta.
  - **Pacotes**: Next.js 16.5.3 e Better Auth 1.7.32. Testes de cálculo em `tests/` (`npm test`).

- **2026-11-02** — Business Intelligence (BI) Sênior com Recharts & Projeções Preditivas (6M, 1A, 2A):
  - **Status Pendente Automático para Datas Futuras & Seletor Visual**: Transações criadas para dias futuros (`date > today` no fuso de Brasília) agora assumem status `"pending"` automaticamente em vez de entrarem como liquidadas, garantindo que sejam contabilizadas imediatamente no painel de "A PAGAR (PENDENTES)" e no calendário até serem quitadas. Adicionado seletor visual e intuitivo no modal rápido (`QuickTransactionModal`) para alternar manualmente entre "Pago (Liquidado)" e "A Pagar (Pendente)".
  - **Provisão Mensal e Desconto/Amortização de Metas**: Implementado cálculo de aporte mensal recomendado baseado na data alvo da meta (ex: Faculdade 2027) com indicação exata de quanto guardar por mês. Adicionado suporte a Resgates manuais (`withdrawGoalAction`) e integração com o modal de Lançamentos Rápidos (`QuickTransactionModal` com opção "Pagar com reserva de uma Meta"), que debita o valor da meta automaticamente e contabiliza a despesa nos dashboards de gastos e BI.
  - **Correção da Porcentagem Garantida do Casamento (Reserva vs Orçamento Total)**: Ajustada a base de cálculo da meta em `actions/casamento.ts`, `actions/dashboard.ts`, `/casamento` e Home (`page.tsx`) para considerar `Math.max(totalCommittedCents, totalBudgetCents)`. A reserva acumulada no cofrinho (ex: R$ 10.000 de R$ 25.000) agora eleva a porcentagem garantida para 40% imediatamente, mesmo antes de contratar ou destinar a fornecedores, visível igualmente para Yuri e Vithória.
  - **Gráfico de Pizza / Donut Interativo de Categorias (`PieChart` Recharts)**: Fatias coloridas por categoria com expansão animada ao passar o mouse (`activeShape`), tooltip customizada em tempo real com valor em R$, porcentagem e frequência de compras, e legenda interativa.
  - **Motor Preditivo & Gráfico de Linhas de Projeção (`AreaChart`/`LineChart`)**: Simulação financeira futura em horizontes de 6 meses, 1 ano (12M) e 2 anos (24M), combinando histórico recente, recorrências ativas e saldo em contas. Apresenta curvas de Receitas Esperadas, Despesas Previstas e Área de Saldo Patrimonial Acumulado com tooltips ricas de BI.
  - **Evolução Histórica Comparativa (`BarChart` Recharts)**: Barras duplas dos últimos 6 meses (Receitas vs Despesas) com tooltips monetárias dinâmicas ao passar o cursor.
  - **Limpeza de Métricas Descartáveis**: Removidas a média diária e os cards isolados de maior categoria/maior compra, dando foco total aos dashboards analíticos executivos.
  - **Faturas no "A PAGAR (PENDENTES)"**: O card resumo da Home consolida faturas abertas de cartões com contas e previsões pendentes (`totalOpenInvoicesCents + expensePendingCents`).
  - **Correção do Bug do Fuso Horário de Brasília**: Utilitários `getLocalTodayDateString` e `getLocalDateParts` travados no fuso `America/Sao_Paulo`.

- **2026-10-28** — Automação de Captura de Notificações Bancárias & Lembretes:
  - **Parser Inteligente do Banrisul (`utils/parsers/banrisul.ts`)**: Suporte a Pix Enviado, Pix Recebido e Compras no Cartão de Crédito (Contactless e BRL/R$), com extração automática de valor em centavos, estabelecimento/remetente, data e final do cartão.
  - **Webhook Seguro de Notificações (`app/api/webhook/notification/route.ts`)**: Endpoint autenticado via token secreto para integração com MacroDroid/Tasker no Android, liberado no middleware `proxy.ts`. Cadastra transações com `source: "auto"`.
  - **Memória Inteligente de Categorias**: Ao capturar um lançamento de um estabelecimento já conhecido (ex: Brasili Burger), o sistema busca automaticamente a categoria anterior utilizada e a sugere no banner.
  - **Aprovação de 1 Toque na Home (`PendingReviewBanner.tsx`)**: Banner interativo que apresenta as movimentações recém-chegadas com botão para confirmação instantânea da categoria sugerida ou seleção rápida entre as principais categorias.
  - **Lembretes de Vencimento de Contas e Casamento**: Monitoramento diário de despesas e parcelas a vencer hoje e amanhã (com alertas de casamento compartilhados para ambos os noivos).

- **2026-10-27** — Refinamentos de UX, Mobile e Dados Pessoais:
  - **Exibição Imediata de Lançamentos nas Últimas Movimentações**: Ajustada ordenação em `actions/dashboard.ts` para `desc(transactions.createdAt)`, garantindo que transações criadas via calendário ou qualquer tela apareçam no topo da lista imediatamente.
  - **Identificação Visual de Bancos e Cartões no Dashboard**: Badges estilizados com pontos de cor e nome de conta bancária ou cartão de crédito em cada uma das últimas movimentações na Home.
  - **Calendário Mobile com Células Maiores e Badges Detalhados**: Células expandidas (`min-h-[96px]`) com exibição de títulos, ícones, cores semânticas e valores em R$ diretamente nos dias, eliminando dots abstratos.
  - **Unificação do Modal do Dia com o Novo Lançamento**: `DayInteractiveModal` reestruturado para exibir primeiro a lista de movimentações agendadas do dia e, abaixo, o botão "+ Fazer lançamento neste dia" que reutiliza o `QuickTransactionModal` com a data do dia pré-selecionada.
  - **Histórico e Evolução Salarial Individual**: Conexão com o banco Neon PostgreSQL via `actions/salarios.ts` e modal `SalaryRecordModal.tsx`. Cada usuário gerencia seus próprios cargos e salários com total privacidade.
  - **Calendário na Barra Inferior Mobile**: Calendário acessível na barra inferior de 5 abas fixas para acesso rápido com 1 toque.
- **2026-10-25** — Refinamentos de UX e Regras de Negócio:
  - **Componente Unificado `ConfirmModal` (Zero `window.confirm`)**:
    - Criado `components/ui/ConfirmModal.tsx` com visual profissional, suporte a temas claro/escuro, backdrop blur e variantes (`danger`, `warning`, `primary`).
    - Substituídas todas as chamadas nativas de `confirm()` do projeto por modais in-app responsivos: `DayInteractiveModal`, `financas/page.tsx`, `AccountModal`, `cartoes/page.tsx`, `GoalModal`, `GoalDetailsModal`, `WeddingItemModal`, `WeddingFundModal`, `empresa/page.tsx` e `configuracoes/page.tsx`.
    - Exclusão do lançamento duplicado de Novembro no banco Neon e funcionamento 100% verificado da lixeira do Calendário.
  - **Calendário Acadêmico Univates & Desconto de Feriados**:
    - Implementadas utilidades `countAcademicDaysInMonth`, `isUnivatesClassDay` e `getUnivatesAcademicHolidays` em `utils/dates.ts`, mapeando exatamente as datas oficiais dos PDFs dos semestres A/2025 e B/2026.
    - Descontados feriados de Carnaval, Tiradentes, Dia do Trabalho, Corpus Christi, Independência, Revolução Farroupilha, Nossa Senhora Aparecida e recesso Univates de Outubro (12 e 13/Out), Finados e Consciência Negra.
    - Sincronização automática em `generateForecastsAction`: Outubro com 15 dias (R$ 675,00 pagos em 10/11) e Novembro com 16 dias (R$ 720,00 pagos em 10/12).
  - **Transporte Ortolan (Diárias & Vencimento no Mês Seguinte)**:
    - Adicionado suporte a `calculation_mode = 'per_day'` com taxa diária (`daily_rate_cents`), dias aplicáveis (`applicable_days`), meses isentos (`exempt_months`) e deslocamento de competência (`billing_shift = 1`).
    - Configurado para Yuri e Vithória: R$ 45,00/dia, Segunda a Quinta, vencimento dia 10 do mês seguinte, sem cobrança em Janeiro e Fevereiro.
    - O valor diário é totalmente preenchível e editável no modal de recorrência para futuros reajustes.
  - **Edição no Calendário do Mês**:
    - No modal do dia no Calendário (`DayInteractiveModal`), adicionado botão de edição (ícone de lápis) para cada lançamento.
    - Card de edição inline permite reajustar o valor e descrição daquele mês específico (ex.: para R$ 800,00 ou qualquer outro valor devido a recessos/faltas) e salvar instantaneamente.
  - **Salário 5º Dia Útil (CLT)**: implementada utilidade `utils/dates.ts` com cálculo exato do 5º dia útil (descontando fins de semana e feriados nacionais fixos). Checkbox no modal de recorrência e geração automática nos calendários e finanças.
  - **Ocultar Liquidados no Calendário**: adicionado toggle "Ocultando Liquidados / Exibindo Todos" no calendário, mantendo marcadores informativos (fechamento de cartão) e ocultando contas já pagas por padrão.
  - **Disponibilidade Real do Dinheiro (Saldo Realmente Livre)**: widget no Dashboard com barra segmentada colorida e 4 blocos de dedução (Saldo Total - Metas/Gastos Futuros como Faculdade - Casamento - Faturas de Cartão Atreladas e Boletos). Detalhamento com tags clicáveis para cada cartão e meta.
  - **Configurações da Empresa VYK**: modal de edição rápida no banner (`/empresa`) permitindo alterar a data alvo de inauguração (atualizando o contador regressivo) e o capital inicial planejado.
  - **Reformulação em Finanças**: remoção do botão confuso "Previsões" (agora calculado automaticamente em segundo plano) e criação de banner de alto destaque para "Contas Fixas & Recorrências Mensais".
  - **Interatividade Total nos Dias do Calendário**: ao clicar em qualquer dia, modal apresenta seletor visual com 4 opções (+ Despesa, + Receita, + Cartão, + Recorrente), abrindo formulários dedicados com navegação de retorno e controle de liquidação/exclusão.



- **2026-10-24** — Fase 10 concluída: PWA configurado (manifest, ícones vetoriais, viewport mobile nativo), polimento de layouts em mobile/desktop, gaveta de navegação, e build de produção 100% validado para deploy na Vercel. Todas as 10 fases da V1 foram entregues com sucesso!
- **2026-10-24** — Fase 9 concluída: Ambientes compartilhados do Casamento e da Empresa VYK conectados ao Neon PostgreSQL. Gerenciamento de contratos com parcelamentos automáticos (1/N), controle de reserva compartilhada ("Cofrinho do Casamento"), contador regressivo dinâmico e metas de capital da futura empresa.
- **2026-10-24** — Fase 8 concluída: Metas Pessoais conectadas ao Neon PostgreSQL. Criação e edição de metas com ícone e cor personalizados, aportes rápidos com cálculo de progresso automático, histórico detalhado de contribuições e integração com modo de privacidade.
- **2026-10-24** — Fase 7 concluída: Calendário conectado ao Neon PostgreSQL. Visualização mensal com totais de receitas e despesas previstas/confirmadas, integração dos dias de fechamento e vencimento de cada cartão ativo e parcelas compartilhadas de fornecedores do casamento.
- **2026-10-24** — Fase 6 concluída: Dashboard conectado ao Neon PostgreSQL. Patrimônio líquido consolidado em tempo real, receitas e despesas do mês, faturas abertas de cartões, últimos 5 lançamentos e banner do casamento integrados com suporte ao modo privacidade.
- **2026-10-24** — Fase 5 concluída: Cartões de Crédito, Faturas e Parcelamento. Lógica matemática de fechamento e melhor dia de compra, distribuição de parcelas (1/N, 2/N) em faturas futuras, tela `/cartoes` e `/cartoes/[id]` integradas ao Neon, pagamento de faturas com débito em conta e modal rápido com suporte a parcelamento. Build 100% OK e verificado no navegador.

- **2026-10-24** — Primeiro Commit Git: Projeto consolidado com Fases 0 a 4 concluídas (Design System, Autenticação Better Auth, Neon PostgreSQL, Contas, Categorias, Lançamentos e Recorrências com previsões automáticas). Arquivos de credenciais locais protegidos no `.gitignore`.
- **2026-10-24** — Fase 4 concluída: Lançamentos e Recorrências com Server Actions e Neon PostgreSQL. Transações reais conectadas ao QuickTransactionModal e tela de Finanças, gerador automático de previsões de despesas/receitas fixas e regra de aporte automático de Casamento. Build 100% OK e verificado no navegador.
- **2026-10-24** — Fase 3 concluída: Contas e Categorias integradas com Server Actions no Neon PostgreSQL. Modais de criação/edição/arquivamento de contas e gerenciamento de categorias implementados e validados no navegador.
- **2026-10-24** — Fase 2 concluída: Neon PostgreSQL conectado e testado, schemas Drizzle aplicados, Better Auth configurado (cadastro fechado), tela de login criada, seed de Yuri & Vithória executado e middleware de proteção ativo. Build 100% OK.
- **2026-10-22** — Melhorias de UX e Novos Módulos: Modo Privacidade global com Zustand ("olhinho" bancário), Calendário em grade estilo Teams/Outlook, novo módulo compartilhado "Empresa VYK" (`/empresa`) e histórico de evolução salarial em `/financas`. Build 100% OK.
- **2026-10-22** — Fase 1 concluída: Design system em `components/ui/`, layout desktop (Sidebar) e mobile (BottomNav + gaveta), FAB "+", modal de lançamento rápido, dashboard e páginas de todas as rotas com mocks. Build 100% OK.
- **2026-10-22** — Fase 0 concluída: Next 16.4.2 + React 19.3 + Tailwind v4, tokens claro/escuro, fontes, providers, deps.
