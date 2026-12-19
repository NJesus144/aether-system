import { ValidationPipe, type ValidationError as ClassValidatorError } from '@nestjs/common';
import { ValidationError } from './errors/app-error.js';

/** Campos com problema: { "name": ["name must be shorter than or equal to 100 characters"] }. */
function collectFields(errors: ClassValidatorError[], prefix = ''): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const error of errors) {
    const path = prefix ? `${prefix}.${error.property}` : error.property;
    if (error.constraints) fields[path] = Object.values(error.constraints);
    if (error.children?.length) Object.assign(fields, collectFields(error.children, path));
  }
  return fields;
}

/** ValidationPipe global: rejeita campos fora do DTO e converte tipos. Erros saem como VALIDATION_ERROR. */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) =>
      new ValidationError('VALIDATION_ERROR', 'Dados inválidos', { fields: collectFields(errors) }),
  });
}
