import type { INestApplication } from '@nestjs/common';
import helmet from 'helmet';
import { AppExceptionFilter } from './common/filters/app-exception.filter.js';
import { createValidationPipe } from './common/validation.js';

/** Configuração comum à API, aos testes e2e e à geração do OpenAPI. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new AppExceptionFilter());
  app.use(helmet());
  app.enableShutdownHooks();
}
