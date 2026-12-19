/**
 * Emblemas em SVG: porte de `emblem()` (Rank) e `medal()` (conquista) de `profile.js` da V8, com a
 * mesma marcação (`svg.emblem.e<rank>.frame<moldura>`, `svg.medal`), para o CSS original valer.
 */
import { GROUP_CUTS, RANKS, RANK_COLORS } from '@aether/domain';
import { Icon, iconPaths, type IconName } from './icons';

const SHIELD = 'M50 10L82 22V48Q81 72 50 92Q19 72 18 48V22Z';
const GEM = 'M50 5 78 42 50 95 22 42Z';
const CROWN = 'M12 25 34 39 50 9 66 39 88 25 77 73 50 89 23 73Z';
const SHAPES = [GEM, GEM, SHIELD, SHIELD, CROWN, CROWN, SHIELD, GEM];
const WING = 'M27 29L1 15 10 35 25 45M24 43L6 38 17 54 26 56M27 55L14 56 33 72';

export function Emblem({ rank, frame = 0 }: { rank: number; frame?: number }) {
  const name = RANKS[rank];
  const rays = rank === 7 ? 12 : 6;
  return (
    <svg
      className={`emblem e${rank} frame${frame}`}
      style={{ color: RANK_COLORS[rank] }}
      viewBox="0 0 100 100"
      aria-label={`Rank ${name}`}
    >
      <g stroke="currentColor" strokeWidth="1.5">
        {rank >= 3 && rank !== 4 && (
          <>
            <path d={WING} fill="currentColor" fillOpacity=".48" />
            <g transform="translate(100 0) scale(-1 1)">
              <path d={WING} fill="currentColor" fillOpacity=".48" />
            </g>
          </>
        )}
        {rank >= 5 && (
          <>
            <circle cx="50" cy="50" r="46" opacity=".6" strokeDasharray="2 4" className="spin" />
            <circle cx="50" cy="50" r="41" opacity=".45" />
          </>
        )}
        <path d={SHAPES[rank]} fill="#061225" strokeWidth="2.8" />
        <path fill="currentColor" opacity=".2" d="M50 16 71 43 50 83 29 43Z" />
        <path d="M50 15 73 44 50 84 27 44Z" strokeOpacity=".55" />
        {rank === 1 && (
          <path stroke="#c5d4da" strokeWidth="4" d="M24 25 13 43 35 79 M76 25 87 43 65 79" />
        )}
        {rank > 1 && <path d="M41 26 50 17 59 26 M41 73 50 82 59 73" />}
        {rank >= 6 &&
          Array.from({ length: rays }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * (rank === 7 ? 30 : 60)} 50 50)`}
              fill="currentColor"
              d="M48 9L50 1 52 9 50 13Z"
            />
          ))}
        <text
          x="50"
          y="62"
          textAnchor="middle"
          style={{ font: `${rank > 5 ? 26 : 37}px Head` }}
          fill="white"
          stroke="none"
        >
          {name}
        </text>
      </g>
    </svg>
  );
}

/** Cor de cada raridade (Comum → Mítica), tirada das cores de Rank como na V8 (`tone`). */
const RARITY_TONES = [0, 1, 2, 3, 5, 4].map((r) => RANK_COLORS[r]);
const RARITY_SYMBOLS = ['◇', '✧', '◈', '✦', '✴', '✹'];
/** Ícone de cada grupo do catálogo (Caçador, Cultivo, Vontade, Criação, Estrategista, secretas, feitos). */
const GROUP_ICONS: IconName[] = ['quest', 'gem', 'heart', 'code', 'flag', 'star', 'cup'];

export function rarityTone(rarityIndex: number): string {
  return RARITY_TONES[rarityIndex] ?? RARITY_TONES[0];
}

/** `tag` da V8: símbolo e nome da raridade, na cor dela. */
export function RarityTag({ rarity, rarityIndex }: { rarity: string; rarityIndex: number }) {
  return (
    <span style={{ color: rarityTone(rarityIndex) }}>
      {RARITY_SYMBOLS[rarityIndex]} {rarity}
    </span>
  );
}

/**
 * Medalha da conquista (`medal` da V8): hexágono na cor da raridade, anel pontilhado e pontos pela
 * posição no grupo. `hidden` = segredo não obtido (cadeado, sem nada que o identifique).
 */
export function Medal(
  props: { hidden: true } | { hidden?: false; index: number; group: number; rarityIndex: number },
) {
  if (props.hidden) {
    return (
      <span className="medal secret">
        <Icon name="lock" />
      </span>
    );
  }
  const { index, group, rarityIndex } = props;
  const k = index - GROUP_CUTS[group] + 1;
  return (
    <svg className="medal" style={{ color: rarityTone(rarityIndex) }} viewBox="0 0 56 56">
      <path d="M28 2 51 15V41L28 54 5 41V15Z" fill="currentColor" fillOpacity=".1" />
      <circle cx="28" cy="28" r="19" opacity=".65" strokeDasharray={`${k * 3} 3`} />
      <path transform="translate(16 14)" d={iconPaths[GROUP_ICONS[group]]} />
      {Array.from({ length: k }, (_, n) => (
        <circle
          key={n}
          fill="currentColor"
          stroke="none"
          cx={28 + (n - (k - 1) / 2) * 3.8}
          cy="42"
          r="1.3"
        />
      ))}
    </svg>
  );
}
