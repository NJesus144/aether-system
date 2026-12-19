'use client';

/** Promoção de Rank (`replay` da V8): os dois emblemas com a animação, o Rank novo e Rever. */
import { RANK_CLASSES, RANK_LEVELS, RANKS } from '@aether/domain';
import { Emblem } from '@/components/aether/emblems';
import { Buttons, Heading, Minor, Primary } from '@/components/aether/primitives';

export function PromotionBody({
  from,
  to,
  frame,
  onContinue,
  onReplay,
}: {
  from: number;
  to: number;
  frame: number;
  onContinue: () => void;
  onReplay: () => void;
}) {
  return (
    <>
      <div className="promotion">
        <Emblem rank={from} frame={frame} />
        <Emblem rank={to} frame={frame} />
      </div>
      <div className="prize">
        <Heading>
          Rank {RANKS[to]} · {RANK_CLASSES[to]}
        </Heading>
        <p>Nível {RANK_LEVELS[to]} alcançado</p>
      </div>
      <Buttons>
        <Primary onClick={onContinue}>Continuar</Primary>
        <Minor onClick={onReplay}>Rever</Minor>
      </Buttons>
    </>
  );
}
