// Prepara o ambiente de desenvolvimento: cria os .env que faltam, sobe o banco e gera o client do Prisma.
// Pode rodar quantas vezes quiser; nunca sobrescreve um .env existente.
// Com --no-db não mexe no Docker (usado no CI).
// Não roda migrations: use `npm run db:migrate` quando houver models.
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Segredos vazios no .env (ex.: JWT_SECRET=) ganham um valor aleatório. */
function fillSecrets(file, app) {
  const content = readFileSync(file, 'utf8');
  const filled = content.replace(/^([A-Z0-9_]*_SECRET)=[ \t]*$/gm, (_, name) => `${name}=${randomBytes(48).toString('base64url')}`);
  if (filled !== content) {
    writeFileSync(file, filled);
    console.log(`segredos gerados em ${app}/.env`);
  }
}

for (const app of ['apps/api', 'apps/web']) {
  const example = join(root, app, '.env.example');
  const target = join(root, app, '.env');
  if (existsSync(example) && !existsSync(target)) {
    copyFileSync(example, target);
    console.log(`criado ${app}/.env`);
  }
  if (existsSync(target)) fillSecrets(target, app);
}

function run(command) {
  console.log(`> ${command}`);
  const result = spawnSync(command, { cwd: root, stdio: 'inherit', shell: true });
  return result.status === 0;
}

if (!process.argv.includes('--no-db') && !run('docker compose up -d --wait')) {
  console.warn('Não foi possível subir o banco. O Docker está rodando? Depois rode: npm run db:up');
}
if (!run('npm run db:generate -w api')) process.exit(1);

console.log('\nPronto. Próximos passos: npm run dev (API em http://localhost:3333/api/docs, web em http://localhost:3000)');
