// Mostra as três variáveis dos avisos, prontas para colar na Vercel. Não grava nada.
import { randomBytes } from "node:crypto";
import { generateVAPIDKeys } from "web-push";

const { publicKey, privateKey } = generateVAPIDKeys();
console.log(`VAPID_PUBLIC_KEY=${publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${privateKey}`);
console.log(`CRON_SECRET=${randomBytes(32).toString("hex")}`);
