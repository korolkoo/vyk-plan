import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import {
  bankAccounts,
  categories,
  creditCards,
  transactions,
  user,
} from "@/lib/db/schema";
import { parseBanrisulNotification } from "@/utils/parsers/banrisul";
import { calculateInvoiceDates } from "@/utils/invoices";
import { parseMoneyToCents } from "@/utils/money";
import { getLocalTodayDateString } from "@/utils/dates";
import { findUserByParam } from "@/utils/users";
import { ensureInvoice, syncInvoiceStatus } from "@/lib/invoices";
import { sendPushToUser } from "@/lib/push";
import { formatCurrency } from "@/utils/format";
import { and, desc, eq, gte, ilike, isNotNull, like, or } from "drizzle-orm";

const DEFAULT_SECRET = process.env.NOTIFICATION_WEBHOOK_SECRET || "vyk_secret_notification";

/** Notificações com texto idêntico dentro deste intervalo são tratadas como repetidas. */
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

function hashText(text: string): string {
  return createHash("sha256").update(text.trim()).digest("hex").slice(0, 16);
}

export async function POST(request: NextRequest) {
  try {
    // 1. Validação de Autenticação / Segredo do Webhook
    const authHeader = request.headers.get("authorization");
    const customHeader = request.headers.get("x-webhook-secret");
    const querySecret = request.nextUrl.searchParams.get("secret");

    // O corpo só pode ser lido uma vez, então lê como texto e depois tenta interpretar
    const rawBody = await request.text();
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(rawBody);
    } catch {
      // JSON inválido (por exemplo, quebras de linha enviadas pelo MacroDroid sem escape)
      const secretMatch = rawBody.match(/"secret"\s*:\s*"([^"]+)"/i);
      const userMatch = rawBody.match(/"user"\s*:\s*"([^"]+)"/i);
      const textMatch = rawBody.match(/"text"\s*:\s*"([\s\S]*)"\s*}?\s*$/i);

      if (textMatch || secretMatch) {
        body = {
          secret: secretMatch ? secretMatch[1] : null,
          user: userMatch ? userMatch[1] : null,
          text: textMatch ? textMatch[1] : rawBody,
        };
      } else if (rawBody) {
        body = { text: rawBody };
      }
    }

    const providedSecret =
      (authHeader && authHeader.replace(/^Bearer\s+/i, "")) ||
      customHeader ||
      querySecret ||
      (typeof body.secret === "string" ? body.secret : null);

    if (providedSecret !== DEFAULT_SECRET) {
      return NextResponse.json(
        { error: "Acesso negado: chave secreta do webhook inválida ou ausente." },
        { status: 401 }
      );
    }

    // 2. Extrai o texto da notificação ou SMS
    const rawText =
      typeof body.text === "string"
        ? body.text
        : typeof body.message === "string"
        ? body.message
        : typeof body.body === "string"
        ? body.body
        : "";

    if (!rawText || !rawText.trim()) {
      return NextResponse.json(
        { error: "O campo 'text' com a mensagem da notificação é obrigatório." },
        { status: 400 }
      );
    }

    // 3. Determina o usuário destinatário (Yuri ou Vithória)
    const targetUserParam =
      typeof body.user === "string"
        ? body.user
        : typeof body.userEmail === "string"
        ? body.userEmail
        : request.nextUrl.searchParams.get("user") || "yuri";

    const targetUser = findUserByParam(await db.select().from(user), targetUserParam);

    if (!targetUser) {
      return NextResponse.json(
        { error: "Nenhum usuário correspondente encontrado no sistema." },
        { status: 404 }
      );
    }

    // 4. Interpreta o texto da notificação via Parser inteligente
    let parsed = parseBanrisulNotification(rawText);
    const isReliable = parsed !== null;

    // Fallback inteligente: se o parser não pegou o padrão exato, mas há um valor em R$ ou BRL
    if (!parsed) {
      const amountMatch = rawText.match(/(?:R\$|BRL)\s*([\d.,]+)/i);
      if (amountMatch) {
        const cents = parseMoneyToCents(amountMatch[1].replace(/[.,]+$/, "")) ?? 0;
        if (cents > 0) {
          const isIncome = /(?:recebeu|recebimento|cr[eé]dito|entrada)/i.test(rawText);
          const isCard = /(?:cart[aã]o|contactless|compra)/i.test(rawText);
          const establishmentMatch = rawText.match(/(?:para|em|de)\s+([A-Za-z0-9À-ÿ\s.-]+?)(?:\s+em|\s+no|\s+do|\.|\n|$)/i);
          const establishment = establishmentMatch ? establishmentMatch[1].trim() : "Banrisul";

          parsed = {
            bank: "banrisul",
            type: isIncome ? "income" : "expense",
            channel: isCard ? "credit_card" : "pix",
            amountCents: cents,
            establishment,
            description: rawText.replace(/\s+/g, " ").slice(0, 120),
            date: getLocalTodayDateString(),
            rawText,
          };
        }
      }
    }

    if (!parsed) {
      // Registra no banco para podermos inspecionar caso não tenha valor
      await db.insert(transactions).values({
        id: "tx_debug_" + Math.random().toString(36).substring(2, 10),
        userId: targetUser.id,
        type: "expense",
        amountCents: 0,
        description: `[Debug] ${rawText.slice(0, 80)}`,
        date: getLocalTodayDateString(),
        status: "pending",
        isForecast: false,
        source: "auto",
        notes: JSON.stringify({ rawText }),
      }).catch(console.error);

      return NextResponse.json({
        success: false,
        status: "ignored",
        message: "Notificação recebida, mas não corresponde a uma transação financeira conhecida do Banrisul.",
        rawText,
      });
    }

    // O celular às vezes envia a mesma notificação mais de uma vez em sequência
    const [duplicate] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, targetUser.id),
          eq(transactions.source, "auto"),
          like(transactions.id, `tx_auto_${hashText(rawText)}_%`),
          gte(transactions.createdAt, new Date(Date.now() - DUPLICATE_WINDOW_MS))
        )
      )
      .limit(1);

    if (duplicate) {
      return NextResponse.json({
        success: true,
        status: "duplicate",
        message: "Esta notificação já foi registrada.",
      });
    }

    // 5. Vincula a Conta Bancária ou Cartão de Crédito correspondente
    let bankAccountId: string | null = null;
    let creditCardId: string | null = null;
    let invoiceId: string | null = null;

    if (parsed.channel === "credit_card") {
      const userCards = await db
        .select()
        .from(creditCards)
        .where(eq(creditCards.userId, targetUser.id));

      const matchedCard =
        userCards.find(
          (c) =>
            c.name.toLowerCase().includes("banrisul") ||
            (parsed.cardLastDigits && c.name.includes(parsed.cardLastDigits))
        ) || userCards[0];

      if (matchedCard) {
        creditCardId = matchedCard.id;

        // Calcula a fatura correspondente da compra no cartão
        const invDates = calculateInvoiceDates(
          parsed.date,
          matchedCard.closingDay,
          matchedCard.dueDay,
          0
        );

        invoiceId = (await ensureInvoice(matchedCard.id, invDates)).id;
      }
    } else {
      // Pix ou débito em conta
      const userAccounts = await db
        .select()
        .from(bankAccounts)
        .where(and(eq(bankAccounts.userId, targetUser.id), eq(bankAccounts.archived, false)));

      const matchedAccount =
        userAccounts.find((a) => a.name.toLowerCase().includes("banrisul")) ||
        userAccounts[0];

      if (matchedAccount) {
        bankAccountId = matchedAccount.id;
      }
    }

    // 6. Inteligência de Memória: Busca se o usuário já classificou esse mesmo estabelecimento antes
    let suggestedCategory: { id: string; name: string; icon: string; color: string } | null = null;

    if (parsed.establishment) {
      const cleanEst = parsed.establishment.trim();
      const firstTwoWords = cleanEst.split(/\s+/).slice(0, 2).join(" ");

      const previousTx = await db
        .select({
          categoryId: transactions.categoryId,
        })
        .from(transactions)
        .where(
          and(
            eq(transactions.userId, targetUser.id),
            isNotNull(transactions.categoryId),
            or(
              ilike(transactions.description, `%${cleanEst}%`),
              ilike(transactions.notes, `%${cleanEst}%`),
              ilike(transactions.description, `%${firstTwoWords}%`),
              ilike(transactions.notes, `%${firstTwoWords}%`)
            )
          )
        )
        .orderBy(desc(transactions.createdAt))
        .limit(1);

      if (previousTx.length > 0 && previousTx[0].categoryId) {
        const [foundCat] = await db
          .select({
            id: categories.id,
            name: categories.name,
            icon: categories.icon,
            color: categories.color,
          })
          .from(categories)
          .where(eq(categories.id, previousTx[0].categoryId))
          .limit(1);

        if (foundCat) {
          suggestedCategory = foundCat;
        }
      }
    }

    // 7. Cadastra o lançamento. O dinheiro já saiu ou entrou no banco, então conta no saldo
    // na hora; só a categoria aguarda confirmação. Textos fora do padrão ficam pendentes.
    // O id por minuto também barra duas cópias que cheguem ao mesmo tempo
    const txId = `tx_auto_${hashText(rawText)}_${Math.floor(Date.now() / 60000)}`;

    const notesPayload = JSON.stringify({
      autoCapture: true,
      establishment: parsed.establishment,
      channel: parsed.channel,
      bank: parsed.bank,
      suggestedCategoryId: suggestedCategory?.id || null,
      suggestedCategoryName: suggestedCategory?.name || null,
      cardLastDigits: parsed.cardLastDigits || null,
      rawText: parsed.rawText,
    });

    await db.insert(transactions).values({
      id: txId,
      userId: targetUser.id,
      type: parsed.type,
      amountCents: parsed.amountCents,
      description: parsed.description,
      date: parsed.date,
      status: isReliable ? "paid" : "pending",
      isForecast: false,
      categoryId: null, // Permanece null até a aprovação de 1 toque no app
      bankAccountId,
      creditCardId,
      invoiceId,
      source: "auto",
      notes: notesPayload,
    }).onConflictDoNothing();

    if (invoiceId) await syncInvoiceStatus(targetUser.id, invoiceId);

    // 8. Revalida as rotas do app para atualizar a UI em tempo real
    revalidatePath("/");
    revalidatePath("/financas");
    revalidatePath("/calendario");

    // O lançamento já está salvo: se o aviso falhar, a captura continua valendo
    await sendPushToUser(targetUser.id, {
      title: `${parsed.establishment || parsed.description}, ${formatCurrency(parsed.amountCents)}`,
      body: suggestedCategory ? `Foi ${suggestedCategory.name}? Toque para confirmar.` : "Toque para escolher a categoria.",
      url: "/",
      tag: txId,
    }).catch((err: unknown) => console.error("Aviso da captura não enviado:", err));

    return NextResponse.json({
      success: true,
      message: "Lançamento capturado automaticamente e aguardando confirmação de categoria.",
      transaction: {
        id: txId,
        user: targetUser.name,
        type: parsed.type,
        channel: parsed.channel,
        amountCents: parsed.amountCents,
        description: parsed.description,
        establishment: parsed.establishment,
        date: parsed.date,
        suggestedCategory,
      },
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Erro desconhecido ao processar notificação";
    console.error("Erro no webhook de notificação:", err);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

