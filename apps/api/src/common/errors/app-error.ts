/**
 * Erros de negócio. O service lança um destes; o filtro global transforma na resposta HTTP.
 * O `code` (UPPER_SNAKE_CASE, prefixado pela feature) é o contrato com o frontend: não mude depois de publicado.
 */
export abstract class AppError extends Error {
  abstract readonly statusCode: number;

  constructor(
    readonly code: string,
    message?: string,
    readonly details?: unknown,
  ) {
    super(message ?? code);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  readonly statusCode = 400;
}

export class UnauthorizedError extends AppError {
  readonly statusCode = 401;
}

export class ForbiddenError extends AppError {
  readonly statusCode = 403;
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
}

export class ConflictError extends AppError {
  readonly statusCode = 409;
}

export class BusinessRuleError extends AppError {
  readonly statusCode = 422;
}
