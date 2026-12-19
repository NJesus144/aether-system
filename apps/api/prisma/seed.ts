// Dados obrigatórios do sistema (ex.: categorias padrão). Use upsert para poder rodar de novo.
// Dados de exemplo para desenvolvimento ficam em um seed separado (ver skill nb:prisma-data).
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main(): Promise<void> {
  // await prisma.category.upsert({ ... });
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
