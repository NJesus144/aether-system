// Dados obrigatórios do sistema. Idempotente: pode rodar de novo sem duplicar nem sobrescrever o que o jogador mudou.
// O app começa vazio, no nível 1 (D8): sem quests nem sessões de exemplo.
import 'dotenv/config';
import {
  INITIAL_ACTIVITY_TYPES,
  INITIAL_CATEGORIES,
  INITIAL_REASONS,
  todayIn,
} from '@aether/domain';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main(): Promise<void> {
  const today = todayIn(process.env.APP_TIMEZONE ?? 'America/Sao_Paulo', new Date());
  // Jogador único (id = 1): o `update` vazio preserva o que já existe.
  await prisma.player.upsert({ where: { id: 1 }, update: {}, create: { id: 1, since: today } });

  // Cadastros iniciais: só entram quando a tabela está vazia, para não desfazer edições do jogador.
  if ((await prisma.category.count()) === 0) {
    await prisma.category.createMany({
      data: INITIAL_CATEGORIES.map((c, position) => ({ ...c, position })),
    });
  }
  if ((await prisma.activityType.count()) === 0) {
    await prisma.activityType.createMany({
      data: INITIAL_ACTIVITY_TYPES.map((name, position) => ({ name, position })),
    });
  }
  if ((await prisma.impedimentReason.count()) === 0) {
    await prisma.impedimentReason.createMany({
      data: INITIAL_REASONS.map((name, position) => ({ name, position })),
    });
  }
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
