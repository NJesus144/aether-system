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
  NETWORK_ERROR: 'Não foi possível falar com o servidor local. Verifique se o Aether está rodando.',
  PLAYER_NAME_REQUIRED: 'Informe um nome.',
  QUEST_TITLE_REQUIRED: 'Informe um título.',
  QUEST_PRIORITY_LIMIT: 'No máximo 3 prioridades por dia',
  QUEST_PRIORITY_NEEDS_DATE: 'Defina uma data para priorizar',
  QUEST_DONE_LOCKED: 'Desfaça a conclusão para alterar',
  QUEST_NOT_FOUND: 'Quest não encontrada. Ela pode ter sido removida.',
  QUEST_DATE_INVALID: 'Escolha uma data entre os anos 2000 e 2099.',
  QUEST_DAY_REQUIRED: 'Escolha um dia ou as quests sem data.',
  QUEST_ALREADY_DONE: 'Esta quest já está concluída.',
  QUEST_NOT_DONE: 'Esta quest não está concluída.',
  QUEST_CANCELLED: 'Esta quest está cancelada. Reabra para alterar.',
  QUEST_NOT_CANCELLED: 'Esta quest não está cancelada.',
  QUEST_ALREADY_CANCELLED: 'Esta quest já está cancelada.',
  QUEST_SAME_DATE: 'Escolha uma data diferente.',
  QUEST_CATEGORY_NOT_FOUND: 'A categoria escolhida não existe mais.',
  QUEST_TYPE_NOT_FOUND: 'O tipo de atividade escolhido não existe mais.',
  QUEST_NOT_RECURRING: 'Esta quest não faz parte de uma série.',
  SERIES_FIRST_DATE_REQUIRED: 'Selecione a primeira data da série.',
  SERIES_DAYS_REQUIRED: 'Selecione ao menos um dia da semana.',
  SERIES_FIRST_MISMATCH: 'A primeira data precisa coincidir com a frequência.',
  QUEST_REASON_NOT_FOUND: 'O motivo escolhido não existe mais.',
  QUEST_CATEGORY_ARCHIVED: 'A categoria escolhida está arquivada.',
  QUEST_TYPE_ARCHIVED: 'O tipo de atividade escolhido está arquivado.',
  QUEST_REASON_ARCHIVED: 'O motivo escolhido está arquivado.',
  CATEGORY_NAME_TAKEN: 'Já existe uma categoria com esse nome.',
  CATEGORY_NAME_REQUIRED: 'Dê um nome à categoria.',
  CATEGORY_NOT_FOUND: 'Categoria não encontrada.',
  TYPE_NAME_TAKEN: 'Já existe um tipo com esse nome.',
  TYPE_NAME_REQUIRED: 'Informe o nome.',
  TYPE_NOT_FOUND: 'Tipo de atividade não encontrado.',
  REASON_NAME_TAKEN: 'Já existe um motivo com esse nome.',
  REASON_NAME_REQUIRED: 'Informe o nome.',
  REASON_NOT_FOUND: 'Motivo não encontrado.',
  GOAL_OVERLAP: 'Já existe uma meta nesse período. Edite a meta existente.',
  GOAL_WEEK_PAST: 'Informe categoria, semana atual ou futura e duração válida.',
  GOAL_WEEK_INVALID: 'Informe categoria, semana atual ou futura e duração válida.',
  GOAL_CATEGORY_NOT_FOUND: 'A categoria escolhida não existe mais.',
  GOAL_CATEGORY_ARCHIVED: 'A categoria escolhida está arquivada.',
  GOAL_NOT_FOUND: 'Meta não encontrada.',
  GOAL_INACTIVE: 'Esta meta já está inativa.',
  DASHBOARD_PERIOD_LIMIT: 'O período personalizado vai de 1 a 366 dias.',
  DASHBOARD_PERIOD_INVALID:
    'Informe datas válidas, com o início antes do fim e terminando até hoje.',
  DASHBOARD_DAY_INVALID: 'Dia inválido.',
  DASHBOARD_CATEGORY_INVALID: 'Categoria inválida.',
  DASHBOARD_TYPE_INVALID: 'Tipo de atividade inválido.',
  DASHBOARD_INSIGHT_NOT_FOUND: 'Este insight não existe mais para o período e os filtros atuais.',
  QUEST_IN_FOCUS: 'Encerre o foco antes de transferir.',
  FOCUS_RUN_ACTIVE: 'Já existe uma sessão de foco em andamento.',
  FOCUS_RUN_NOT_FOUND: 'Nenhuma sessão de foco em andamento.',
  FOCUS_RUN_PAUSED: 'A sessão já está pausada.',
  FOCUS_RUN_RUNNING: 'A sessão já está em andamento.',
  FOCUS_RUN_OLD_DAY: 'Salve a sessão anterior antes de começar a de hoje.',
  FOCUS_RUN_NOT_DUE: 'O tempo desta sessão ainda não acabou.',
  FOCUS_RUN_NO_LIMIT: 'O cronômetro livre não tem limite para estender.',
  FOCUS_QUEST_NOT_AVAILABLE: 'Escolha uma quest pendente de hoje.',
  FOCUS_QUEST_NOT_ELIGIBLE: 'Escolha uma quest pendente até hoje.',
  FOCUS_NO_FREE_SLOT:
    'O dia não tem um intervalo livre para esta sessão. Ajuste o registro antes de continuar.',
  FOCUS_TIME_CONFLICT:
    'O horário coincide com outra sessão ou excede o dia. Ajuste o início em Horário e observação.',
  FOCUS_DAY_INVALID: 'Verifique a data e a duração.',
  FOCUS_SESSION_NOT_FOUND: 'Registro de foco não encontrado.',
  FOCUS_FILTER_REQUIRED: 'Escolha um dia ou uma quest.',
  REVIEW_DATE_FUTURE_REQUIRED: 'Escolha uma data futura.',
  REVIEW_DAY_FUTURE: 'Não é possível encerrar um dia que ainda não chegou.',
  REVIEW_ITEM_DUPLICATED: 'Uma pendência aparece mais de uma vez na revisão.',
  REVIEW_QUEST_NOT_PENDING:
    'Uma das pendências mudou. Feche este diálogo e abra Encerrar dia de novo.',
  TITLE_NOT_UNLOCKED: 'Este título ainda não foi liberado.',
  TITLE_NOT_AVAILABLE: 'Esta conquista não libera título.',
  FRAME_NOT_UNLOCKED: 'Esta moldura ainda não foi liberada.',
  NAME_EFFECT_NOT_UNLOCKED: 'O brilho do nome requer Aquele que Desafiou os Céus.',
  PAYLOAD_TOO_LARGE: 'O arquivo passa de 16 MB.',
  // A tela de backup mostra a mensagem da API, que diz o registro com problema; estas são o reserva.
  BACKUP_FORMAT_INVALID: 'Arquivo de backup inválido: não é um backup do Aether System.',
  BACKUP_VERSION_UNSUPPORTED: 'Arquivo de backup inválido: versão não suportada.',
  BACKUP_DATA_INVALID: 'Arquivo de backup inválido: dados fora do formato.',
  BACKUP_DUPLICATE_ID: 'Arquivo de backup inválido: há registros repetidos.',
  BACKUP_REFERENCE_INVALID:
    'Arquivo de backup inválido: há registros ligados a itens que não estão no arquivo.',
  BACKUP_TOO_LARGE: 'Arquivo de backup inválido: registros demais.',
  BACKUP_PLAYER_NOT_FOUND: 'Ainda não há perfil para exportar. Abra Hoje e tente de novo.',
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
export function applyApiErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
): void {
  if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
    const fields =
      (error.details as { fields?: Record<string, string[]> } | undefined)?.fields ?? {};
    const entries = Object.entries(fields);
    for (const [field, messages] of entries) {
      setError(field as Path<T>, { type: 'server', message: messages[0] });
    }
    if (entries.length > 0) return;
  }
  toast.error(getErrorMessage(error));
}
