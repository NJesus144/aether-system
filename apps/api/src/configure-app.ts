import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppExceptionFilter } from './common/filters/app-exception.filter.js';
import { createValidationPipe } from './common/validation.js';

/** Maior corpo JSON aceito (o arquivo de backup restaurado). */
export const JSON_BODY_LIMIT = '16mb';

/** Configuração comum à API, aos testes e2e e à geração do OpenAPI. */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix('api');
  app.useBodyParser('json', { limit: JSON_BODY_LIMIT });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new AppExceptionFilter());
  app.use(helmet());
  app.enableShutdownHooks();
}
