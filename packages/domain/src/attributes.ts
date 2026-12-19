import { ATTRIBUTES, UNCATEGORIZED, type AttributeKey } from './tables.js';

/** Minúsculas e sem acento, para comparar termos. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

const FAITH =
  /\b(devociona(is|l)|biblia|biblic[oa]s?|oracao|oracoes|orar|rezar|culto|igreja|salmos?|evangelho|espiritualidade|fe|jejum espiritual)\b/;
const STRENGTH =
  /\b(academia|correr|corrida|caminhada|bike|ciclismo|pedalar|musculacao|cardio|aerobico|esteira|trote|futebol|pilates|esportes|luta|lutas|mma|natacao|nadar|treino|treinar|artes? marcia(is|l)|jiu[ -]?jitsu|muay thai|judo|karate|boxe|crossfit|esporte|yoga|atividade fisica|calistenia|alongamento)\b/;
const INTELLECT =
  /\b(ler|leitura|estudos?|estudar|aprender|aulas?|cursos?|simulados?|revisar|revisao|certificacao|programar|codigo|ingles|projetos?|flashcards?|aws|rag|algoritmos?|ia|desenvolvimento|matematica|prova|pesquisa|implementar|escrever|livro|faculdade)\b/;
const INTELLECT_TRAINING =
  /trein(ar|o) (de )?(ingles|ia|programacao|modelo|algoritmos|redacao|pronuncia)/;

/** Posições de tipo que levam a INT quando nada mais decide: Estudo teórico, Projeto, Revisão. */
const INTELLECT_TYPES = [0, 2, 3];

function guess(text: string): AttributeKey | null {
  if (FAITH.test(text)) return 'FE';
  if (STRENGTH.test(text)) return 'STR';
  if (INTELLECT.test(text)) return 'INT';
  return null;
}

export interface RecommendInput {
  title: string | null | undefined;
  /** Nome da categoria; nulo = "Não categorizado". */
  categoryName: string | null | undefined;
  /** Posição do tipo de atividade (0 = Estudo teórico…). */
  typeIndex: number | null | undefined;
}

/** Atributo automático: título, depois categoria, depois tipo (porte de `recommend`). Nulo = nenhum. */
export function recommendAttribute({
  title,
  categoryName,
  typeIndex,
}: RecommendInput): AttributeKey | null {
  const name = normalize(title || '');
  const category = normalize(categoryName || UNCATEGORIZED);
  return (
    (INTELLECT_TRAINING.test(name) ? 'INT' : guess(name)) ??
    guess(category) ??
    (category === 'saude'
      ? 'STR'
      : typeIndex !== null && typeIndex !== undefined && INTELLECT_TYPES.includes(typeIndex)
        ? 'INT'
        : null)
  );
}

/** Escolha do jogador: um atributo, "none" (Sem atributo) ou nulo/"auto" (Automático). */
export type AttributeChoice = AttributeKey | 'none' | 'auto' | null;

export interface EffectiveAttributeInput extends RecommendInput {
  attribute: AttributeChoice | undefined;
  done: boolean;
  /**
   * Atributo congelado na conclusão (modo automático): `'none'` = concluída sem atributo;
   * nulo ou ausente = nada congelado.
   */
  earned?: AttributeKey | 'none' | null;
}

export function isAttributeKey(value: unknown): value is AttributeKey {
  return ATTRIBUTES.some((a) => a.key === value);
}

/** Atributo que a quest rende: manual, "Sem atributo" ou automático (congelado na conclusão). */
export function effectiveAttribute(quest: EffectiveAttributeInput): AttributeKey | null {
  if (quest.attribute === 'none') return null;
  if (isAttributeKey(quest.attribute)) return quest.attribute;
  if (quest.done && quest.earned) return quest.earned === 'none' ? null : quest.earned;
  return recommendAttribute(quest);
}
