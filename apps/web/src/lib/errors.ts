import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { toast } from 'sonner';

/** Corpo de erro padrão da API: { statusCode, code, message, details?, path, timestamp }. */
interface ApiErrorBody {
  statusCode?: number;
  code?: string;
  message?: string;
  details?: unknown;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  static from(status: number, body: unknown): ApiError {
    const data = (typeof body === 'object' && body !== null ? body : {}) as ApiErrorBody;
    return new ApiError(status, data.code ?? 'UNKNOWN_ERROR', data.message ?? 'Erro', data.details);
  }
}

/**
 * Mensagem em português para cada código de erro da API.
 * Toda feature nova acrescenta aqui os códigos dela (ex.: ACCOUNT_NAME_TAKEN).
 */
export const errorMessages: Record<string, string> = {
  VALIDATION_ERROR: 'Confira os campos destacados.',
  BAD_REQUEST: 'Não foi possível processar o pedido.',
  UNAUTHORIZED: 'Sua sessão expirou. Entre novamente.',
  FORBIDDEN: 'Você não tem permissão para fazer isso.',
  NOT_FOUND: 'Não encontrado.',
  CONFLICT: 'Este registro já existe.',
  TOO_MANY_REQUESTS: 'Muitas tentativas. Aguarde um pouco.',
  INTERNAL_ERROR: 'Algo deu errado do nosso lado. Tente novamente.',
  NETWORK_ERROR: 'Sem conexão com o servidor.',
};

const fallbackMessage = 'Algo deu errado. Tente novamente.';

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const message = errorMessages[error.code];
    if (!message && process.env.NODE_ENV !== 'production') {
      console.warn(`Código de erro sem tradução em lib/errors.ts: ${error.code}`);
    }
    return message ?? fallbackMessage;
  }
  return fallbackMessage;
}

/**
 * Aplica um erro da API num formulário: VALIDATION_ERROR vira erro em cada campo;
 * os demais aparecem num toast.
 */
export function applyApiErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>): void {
  if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
    const fields = (error.details as { fields?: Record<string, string[]> } | undefined)?.fields ?? {};
    const entries = Object.entries(fields);
    for (const [field, messages] of entries) {
      setError(field as Path<T>, { type: 'server', message: messages[0] });
    }
    if (entries.length > 0) return;
  }
  toast.error(getErrorMessage(error));
}
