// Gera apps/api/openapi.json sem subir o servidor e sem precisar do banco.
// Rode com `npm run openapi` (o build é necessário para o plugin do Swagger ler os DTOs).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../app.module.js';
import { configureApp } from '../configure-app.js';
import { buildOpenApiDocument } from '../openapi.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: ['error', 'warn'],
});
configureApp(app);
const document = buildOpenApiDocument(app);
const target = join(process.cwd(), 'openapi.json');
writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`);
await app.close();
process.stdout.write(`OpenAPI gerado em ${target}\n`);
