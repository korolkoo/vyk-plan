<p align="center">
  <img src="docs/capa.svg" alt="vyk" width="100%">
</p>

<h1 align="center">vyk plan</h1>

<p align="center">
  O controle financeiro da casa, feito para duas pessoas.<br>
  Contas, cartões, contas fixas, metas e o casamento, no celular e no computador.
</p>

<p align="center">
  <a href="#o-que-dá-para-fazer">O que dá para fazer</a> ·
  <a href="#como-funciona-por-dentro">Como funciona</a> ·
  <a href="#o-banco-de-dados">Banco de dados</a> ·
  <a href="#glossário">Glossário</a> ·
  <a href="#rodar-no-computador">Rodar no computador</a>
</p>

<table align="center">
  <tr>
    <td align="center"><img src="docs/tela-inicio.jpg" alt="Tela de início, com o valor livre para gastar" width="240"></td>
    <td align="center"><img src="docs/tela-calendario.jpg" alt="Calendário do mês, com o que vence em cada dia" width="240"></td>
    <td align="center"><img src="docs/tela-historico.jpg" alt="Histórico de movimentações com busca e filtros" width="240"></td>
  </tr>
  <tr>
    <td align="center">Início</td>
    <td align="center">Calendário</td>
    <td align="center">Histórico</td>
  </tr>
</table>

<p align="center"><sub>Os valores das imagens são inventados.</sub></p>

## O que dá para fazer

O app tem duas partes. Na individual, cada pessoa vê só o que é dela. Na compartilhada, os dois veem e editam.

| Tela | Para que serve | Quem vê |
|---|---|---|
| **Início** | Quanto está livre para gastar, já descontando metas, casamento e contas a pagar | Só você |
| **Finanças** | Lançamentos do mês, relatórios, contas fixas e histórico do salário | Só você |
| **Histórico** | Todas as movimentações, inclusive entre contas, com busca e filtros | Só você |
| **Calendário** | O que entra, o que vence e o que já foi pago em cada dia | Só você, mais as parcelas do casamento |
| **Contas** | Saldo e extrato de cada conta | Só você |
| **Cartões** | Faturas, limite e compras parceladas | Só você |
| **Metas** | Quanto já foi guardado e quanto guardar por mês | Só você |
| **Casamento** | Fornecedores, parcelas, dinheiro guardado e previsão | Os dois |
| **Empresa** | Dinheiro guardado e custos para abrir a empresa | Os dois |

O botão **+** faz um lançamento de qualquer tela. O app também pode ser instalado no celular, como os da loja, e tem tema claro e escuro.

## Como funciona por dentro

Pense em um restaurante. A **tela** é o salão, o **servidor** é a cozinha e o **banco de dados** é a despensa. O cliente nunca entra na despensa: ele pede, e a cozinha busca só o que é dele.

```mermaid
flowchart LR
    A["Celular ou computador<br/>(as telas)"] -->|"pedido"| B{"Porteiro<br/>proxy.ts"}
    B -->|"sem login"| C["Tela de entrar"]
    B -->|"com login"| D["Servidor na Vercel<br/>(as ações)"]
    D -->|"confere quem é e filtra"| E[("Banco Neon<br/>(os dados)")]
    F["Notificação do Banrisul<br/>no celular"] -->|"com chave secreta"| D
```

Quando você marca uma conta como paga:

1. A tela avisa o servidor qual conta foi marcada.
2. O servidor confere quem está pedindo e se a conta é dessa pessoa.
3. Ele grava a mudança no banco de dados.
4. As telas buscam os valores de novo, e o saldo aparece atualizado.

### As ferramentas usadas

| Ferramenta | O que é | O que faz aqui |
|---|---|---|
| [Next.js](https://nextjs.org) | Base para criar sites e apps | Junta as telas e o servidor em um projeto só |
| [React](https://react.dev) | Forma de montar telas em peças | Cada botão, lista ou cartão é uma peça reutilizada |
| [TypeScript](https://www.typescriptlang.org) | JavaScript com conferência | Avisa sobre muitos erros antes de o app ir ao ar |
| [Tailwind CSS](https://tailwindcss.com) | Forma de escrever o visual | Cores, espaços e tamanhos |
| [Neon](https://neon.com) | Banco de dados na internet | Guarda todos os dados |
| [Drizzle](https://orm.drizzle.team) | Tradutor entre o código e o banco | Lê e grava os dados com segurança |
| [Better Auth](https://www.better-auth.com) | Sistema de login | Cuida das senhas e de quem está conectado |
| [Recharts](https://recharts.org) | Biblioteca de gráficos | Pizza, barras e previsão dos relatórios |
| [Zustand](https://zustand.docs.pmnd.rs) | Memória das telas | Lembra, por exemplo, se os valores estão escondidos |
| [Vercel](https://vercel.com) | Hospedagem | Deixa o app no ar |

## As pastas

```text
vyk-plan/
├── app/          As telas. Cada pasta vira um endereço: app/(app)/metas é /metas
├── components/   As peças das telas: botões, listas, formulários, menus
├── actions/      O que o servidor faz: buscar, criar, editar e excluir
├── lib/          Conexão com o banco, login e desenho das tabelas
├── utils/        Contas e regras: dinheiro, datas, faturas, previsões
├── store/        O que a tela lembra enquanto está aberta
├── types/        O formato de cada dado (o que uma meta ou um cartão tem)
├── mocks/        Dados inventados, no mesmo formato dos verdadeiros
├── tests/        Conferência automática dos cálculos
├── scripts/      Tarefas avulsas, como criar os dois usuários
├── public/       Ícones do app
├── docs/         Imagens deste documento
├── vercel.json   A hora dos avisos diários
├── proxy.ts      O porteiro: manda para o login quem não entrou
└── AGENTS.md     Regras e histórico do projeto, para quem for mexer no código
```

## O banco de dados

O banco é um conjunto de **tabelas**, parecidas com abas de uma planilha. Cada **linha** é um registro e cada **coluna** é uma informação dele.

| Tabela | O que guarda |
|---|---|
| `user`, `session`, `account`, `verification` | Pessoas, senhas embaralhadas e aparelhos conectados |
| `bank_accounts` | Contas do banco, poupança e carteira |
| `credit_cards`, `card_invoices` | Cartões e a fatura de cada mês |
| `transactions` | Todos os lançamentos. É a tabela principal |
| `categories` | Mercado, moradia, lazer e as que vocês criarem |
| `recurrences` | Regras das contas fixas e do salário |
| `goals`, `goal_contributions` | Metas e cada valor guardado ou retirado |
| `salary_records` | Histórico de cargos e salários |
| `push_subscriptions` | Aparelhos que recebem avisos |
| `wedding_settings`, `wedding_items`, `wedding_installments`, `wedding_fund_entries` | Data, fornecedores, parcelas e dinheiro do casamento |
| `company_settings`, `company_cost_items`, `company_fund_entries` | Data, custos e dinheiro da empresa |

As tabelas se ligam por códigos. Um lançamento guarda o código da pessoa, da conta e da categoria, e assim o app sabe de quem é e de onde saiu.

```mermaid
erDiagram
    PESSOA ||--o{ CONTA : tem
    PESSOA ||--o{ CARTAO : tem
    PESSOA ||--o{ META : tem
    CONTA ||--o{ LANCAMENTO : movimenta
    CARTAO ||--o{ FATURA : gera
    FATURA ||--o{ LANCAMENTO : reune
    CATEGORIA ||--o{ LANCAMENTO : organiza
    CONTA_FIXA ||--o{ LANCAMENTO : cria
    META ||--o{ VALOR_GUARDADO : soma
    FORNECEDOR ||--o{ PARCELA : divide
```

### Regras que mantêm os valores certos

- **Dinheiro em centavos.** R$ 12,50 é guardado como `1250`. Números inteiros evitam erro de arredondamento.
- **Compra no cartão conta uma vez.** O saldo da conta só muda quando a fatura é paga.
- **Transferência não é gasto.** O dinheiro só troca de conta.
- **Previsto e pago são diferentes.** O previsto aparece no calendário, mas não muda o saldo.
- **Reserva do casamento.** O dinheiro continua na poupança de cada um. O app só marca quanto dela é do casamento.
- **Horário de Brasília** em todas as datas.

## Segurança

- Só entra quem tem usuário. Não existe cadastro aberto.
- As senhas são guardadas embaralhadas. Nem quem abre o banco consegue ler.
- O servidor confere de quem é cada dado individual antes de mostrar ou mudar.
- As chaves ficam no arquivo `.env.local`, que não vai para o GitHub.

> [!WARNING]
> **Só abrir o app já grava no banco.** Ele cria as previsões e as faturas do mês. Para testar, use uma cópia do banco, nunca o verdadeiro.

## Glossário

| Termo | Em português simples |
|---|---|
| **Repositório** | A pasta do projeto no GitHub, com todo o histórico |
| **Commit** | Um ponto salvo na história do projeto, com uma descrição do que mudou |
| **Branch** | Uma cópia paralela para mexer sem afetar a principal. Existe no código e também no banco |
| **main** | A branch principal. O que está nela é o que vai ao ar |
| **Merge** | Juntar uma branch na outra |
| **Deploy** | Colocar uma versão no ar |
| **Build** | Preparar e otimizar o app para o deploy |
| **Front-end** | A parte que aparece na tela |
| **Back-end** ou **servidor** | A parte que trabalha escondida: confere, calcula e grava |
| **Server Action** | Uma tarefa do servidor chamada direto pela tela. Ficam em `actions/` |
| **Componente** | Uma peça de tela que se repete, como um botão |
| **Banco de dados** | Onde as informações ficam guardadas |
| **PostgreSQL** | O tipo de banco usado, um dos mais conhecidos |
| **ORM** | O tradutor entre o código e o banco. Aqui é o Drizzle |
| **Schema** | O desenho das tabelas. Fica em `lib/db/schema.ts` |
| **Migração** | Uma mudança no desenho das tabelas |
| **Seed** | O primeiro preenchimento do banco. Aqui, cria os dois usuários |
| **Backup** | Uma cópia de segurança dos dados |
| **Variável de ambiente** | Uma configuração guardada fora do código, como a chave do banco |
| **Webhook** | Um endereço que recebe avisos de outro programa. Aqui, as notificações do Banrisul |
| **Sessão** | O que mantém você conectado. Dura até 30 dias sem uso |
| **Notificação push** | Um aviso que chega mesmo com o app fechado |
| **Cron** | Uma tarefa com hora marcada. Aqui, os avisos das 8h |
| **Service worker** | Um pequeno programa que fica no aparelho para receber os avisos. Fica em `public/sw.js` |
| **PWA** | Um site que pode ser instalado no celular como aplicativo |
| **Mock** | Dado inventado, para testar sem usar o verdadeiro |

## Rodar no computador

É preciso ter o [Node.js](https://nodejs.org) (versão 20.9 ou mais nova) e uma **branch de teste** no Neon.

**1. Baixe o projeto e as dependências**

```bash
git clone https://github.com/korolkoo/vyk-plan.git
cd vyk-plan
npm install
```

**2. Crie o arquivo `.env.local`** na pasta do projeto

```bash
DATABASE_URL="endereço da branch de TESTE no Neon"
BETTER_AUTH_SECRET="um texto longo e aleatório"
BETTER_AUTH_URL="http://localhost:3000"
NOTIFICATION_WEBHOOK_SECRET="outro texto longo e aleatório"
```

| Variável | Para que serve |
|---|---|
| `DATABASE_URL` | Endereço e senha do banco |
| `BETTER_AUTH_SECRET` | Protege o login |
| `BETTER_AUTH_URL` | Endereço em que o app está aberto |
| `NOTIFICATION_WEBHOOK_SECRET` | Chave que o celular envia junto com a notificação do banco |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Provam que o aviso veio deste app. Opcionais no computador |
| `CRON_SECRET` | Senha da agenda diária. Só a Vercel precisa |

**3. Abra o app** e entre em <http://localhost:3000>

```bash
npm run dev
```

### Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre o app no computador, para mexer e testar |
| `npm test` | Confere se os cálculos estão certos. Não usa o banco |
| `npm run lint` | Procura erros comuns no código |
| `npm run build` | Prepara a versão que vai ao ar |
| `npm run avisos:chaves` | Cria as chaves dos avisos e mostra na tela. Não grava nada |

### Colocar no ar

A Vercel publica sozinha o que chega na branch `main`. As mesmas variáveis do passo 2 ficam cadastradas lá, com o endereço do banco verdadeiro. Antes de publicar, crie uma branch de backup no Neon.

## Avisos no celular

Todo dia, por volta das 8h, o app avisa o que vence hoje e amanhã: contas, faturas de cartão e parcelas do casamento. Chega mesmo com o app fechado. Cada pessoa recebe só as contas dela, e as parcelas do casamento vão para os dois.

Para ligar, abra **Configurações → Avisos** em cada aparelho. No iPhone, o app precisa estar na tela de início.

```mermaid
flowchart LR
    A["Agenda da Vercel<br/>todo dia às 8h"] --> B["Servidor<br/>vê o que vence"]
    B --> C["Google ou Apple<br/>entregam a mensagem"]
    C --> D["Celular<br/>mostra o aviso"]
```

**Para funcionar no ar, uma única vez:**

1. No Neon, abra o SQL Editor na branch certa e rode o conteúdo de `scripts/avisos.sql`. Ele só cria uma tabela nova.
2. Rode `npm run avisos:chaves` e cadastre as três linhas na Vercel, em Environment Variables.
3. Publique o app.

## Captura das notificações do Banrisul

No Android, um app como o MacroDroid lê a notificação do banco e envia o texto para o vyk. O lançamento aparece na tela de início, e basta escolher a categoria. Quem ligou os avisos também é avisado na hora. O envio só é aceito com a chave secreta.

## Cores

| Nome | Cor | Uso |
|---|---|---|
| Aurora | `#F6F9FE` | Fundo |
| Navy | `#173B64` | Textos, logo e destaques |
| Powder | `#A3C5EB` | Detalhes e bordas |
| Naples | `#FEDE6F` | Botões principais |
| Alice | `#FFFAA4` | Logo no tema escuro |

---

<p align="center"><sub>Feito em casa, para a casa.</sub></p>
