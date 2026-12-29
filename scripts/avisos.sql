-- Tabela dos aparelhos que recebem avisos. Só cria o que falta: não muda nem apaga nada que já existe.
create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id text not null references "user"(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamp not null default now()
);
