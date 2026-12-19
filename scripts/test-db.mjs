// Bancos descartáveis para os testes: apaga e recria `<banco>_<sufixo>` e aplica as migrations.
// Nunca toca no banco de desenvolvimento, e só funciona em servidor local.
//
// Uso: node scripts/test-db.mjs <sufixo>     (ex.: test)
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const api = join(root, 'apps/api');

/** Endereço do banco descartável, a partir do DATABASE_URL de apps/api/.env. */
export function testDatabaseUrl(suffix) {
  if (!/^[a-z]+$/.test(suffix)) throw new Error('O sufixo do banco deve ter só letras minúsculas.');
  const envFile = join(api, '.env');
  if (!existsSync(envFile)) throw new Error('apps/api/.env não existe. Rode: npm run setup');
  const value = readFileSync(envFile, 'utf8').match(/^DATABASE_URL\s*=\s*["']?([^"'\r\n]+)/m)?.[1];
  if (!value) throw new Error('DATABASE_URL não está em apps/api/.env.');
  const url = new URL(value);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error(`O DATABASE_URL aponta para ${url.hostname}. Banco de teste só em servidor local.`);
  }
  url.pathname = `${url.pathname}_${suffix}`;
  return url.toString();
}

/** Apaga, recria e migra o banco descartável. Devolve o endereço dele. */
export async function resetTestDatabase(suffix) {
  const url = testDatabaseUrl(suffix);
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  const server = new URL(url);
  server.pathname = '/postgres';
  server.search = '';

  const client = new pg.Client({ connectionString: server.toString() });
  try {
    await client.connect();
  } catch (error) {
    throw new Error(`O banco não respondeu (${error.code ?? error.message}). Rode: npm run db:up`);
  }
  try {
    const id = client.escapeIdentifier(name);
    await client.query(`DROP DATABASE IF EXISTS ${id} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${id}`);
  } finally {
    await client.end();
  }

  const migrations = join(api, 'prisma/migrations');
  const hasMigrations =
    existsSync(migrations) && readdirSync(migrations, { withFileTypes: true }).some((entry) => entry.isDirectory());
  if (hasMigrations) {
    const result = spawnSync('npx prisma migrate deploy', {
      cwd: api,
      shell: true,
      encoding: 'utf8',
      env: { ...process.env, DATABASE_URL: url },
    });
    if (result.status !== 0) throw new Error(`As migrations falharam:\n${result.stdout}${result.stderr}`);
  }
  return url;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const url = await resetTestDatabase(process.argv[2] ?? 'test');
    console.log(`Banco ${new URL(url).pathname.slice(1)} recriado.`);
  } catch (error) {
    console.error(`✗ ${error.message}`);
    process.exit(1);
  }
}
