// Testes de tela (Playwright): recria o banco de teste, faz o build, sobe API e web em portas próprias e roda
// apps/web/e2e. Não usa o banco nem as portas de desenvolvimento, então pode rodar com o `npm run dev` aberto.
//
// Uso: npm run test:ui -- [--screenshots] [opções do playwright, ex.: e2e/auth.spec.ts --headed]
import { createHash, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resetTestDatabase } from './test-db.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const screenshots = args.includes('--screenshots');
const playwrightArgs = args.filter((arg) => arg !== '--screenshots').map((arg) => `"${arg}"`);

function run(label, command, cwd, env) {
  console.log(`> ${label}`);
  const result = spawnSync(command, { cwd, shell: true, stdio: 'inherit', env: { ...process.env, ...env } });
  if (result.status !== 0) {
    console.error(`✗ ${label} falhou.`);
    process.exit(result.status || 1);
  }
}

function canListen(port) {
  return new Promise((done) => {
    const server = createServer();
    server.once('error', () => done(false));
    server.once('listening', () => server.close(() => done(true)));
    server.listen(port);
  });
}

/** No Windows, Docker e WSL atendem uma porta sem impedir outro programa de abri-la: pergunte antes. */
function isAnswering(port) {
  return new Promise((done) => {
    const socket = connect({ port, host: '127.0.0.1' });
    const finish = (answering) => {
      socket.destroy();
      done(answering);
    };
    socket.setTimeout(500, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

async function freePort(start) {
  for (let port = start; port < start + 50; port += 1) {
    if (!(await isAnswering(port)) && (await canListen(port))) return port;
  }
  throw new Error(`Nenhuma porta livre a partir de ${start}.`);
}

// Faixa alta e fixa por projeto: longe das portas comuns (4000, 8000...), que outro programa pode abrir no meio do
// teste, e igual a cada rodada, para aproveitar o cache do build.
const portBase = 20000 + (createHash('sha256').update(root).digest().readUInt16BE(0) % 100) * 100;

try {
  const apiPort = await freePort(portBase);
  const webPort = await freePort(portBase + 50);
  const databaseUrl = await resetTestDatabase('test');
  const admin = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: randomBytes(12).toString('hex') };

  // O endereço da API entra no build do Next (rewrites), por isso o build vem com API_URL.
  run('build', 'npm run build', root, { API_URL: `http://localhost:${apiPort}` });
  // O `next start` grava as páginas que regenera em .next/server/route-cache e, ao responder, prefere
  // essas cópias às do build. Elas não carregam a versão do build: quando o turbo restaura um build
  // do cache, sobram as cópias gravadas pelo servidor de outro build. O navegador recebe o HTML de
  // um build e os dados de navegação (RSC) de outro, e o Next troca cada clique de tela por uma
  // recarga completa (com as boas-vindas de novo). Cada rodada começa sem essas cópias.
  rmSync(join(root, 'apps/web/.next/server/route-cache'), { recursive: true, force: true });
  run('seed', 'npm run db:seed -w api', root, { DATABASE_URL: databaseUrl, ...admin });
  run('testes de tela', `npx playwright test ${playwrightArgs.join(' ')}`, join(root, 'apps/web'), {
    ...admin,
    DATABASE_URL: databaseUrl,
    UI_API_PORT: String(apiPort),
    UI_WEB_PORT: String(webPort),
    UI_SCREENSHOTS: screenshots ? '1' : '',
  });
} catch (error) {
  console.error(`✗ ${error.message}`);
  process.exit(1);
}
