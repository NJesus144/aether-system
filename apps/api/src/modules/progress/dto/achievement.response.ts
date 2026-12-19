export class RequirementResponse {
  /** quests, focusSeconds (segundos), consistentWeeks, deliveries, fullDays ou secret. */
  kind: string;
  /** Valor exigido. */
  need: number;
  /** Valor atual. */
  value: number;
}

/** Conquista do catálogo. Segredo não obtido nunca sai na API (nome e condição ocultos). */
export class AchievementResponse {
  /** Índice no catálogo (0–35). */
  index: number;
  name: string;
  /** Requisito em texto. */
  requirement: string;
  /** Texto narrativo. */
  story: string;
  rarity: string;
  /** Posição da raridade (0 = Comum … 5 = Mítica). */
  rarityIndex: number;
  /** Grupo do catálogo (0 = Caçador … 5 = secretas, 6 = feitos lendários). */
  group: number;
  /** Título que a conquista libera; nulo = nenhum. */
  title: string | null;
  /** XP da conquista. */
  xp: number;
  secret: boolean;
  /** Para sempre depois de obtida (Caminho do Cultivo, D4). */
  permanent: boolean;
  /** Libera uma moldura exclusiva (34 e 35). */
  frame: boolean;
  /** Libera o brilho do nome (35). */
  nameEffect: boolean;
  requirements: RequirementResponse[];
  /** Progresso de 0 a 1. */
  ratio: number;
  /** Dia do desbloqueio (`YYYY-MM-DD`); nulo = não obtida. */
  unlockedOn: string | null;
}
