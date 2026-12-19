'use client';

import { ATTRIBUTES, fmt, RANKS, XP_PER_LEVEL } from '@aether/domain';
import { Emblem } from '@/components/aether/emblems';
import { Icon } from '@/components/aether/icons';
import { Btn, IconButton, Line, Mut, Panel, Row } from '@/components/aether/primitives';
import type { Profile } from '../api';

/** `playerPanel` da V8: emblema, Rank, nome, título, nível, barra de XP, início e próximo Rank. */
export function PlayerPanel({
  profile: p,
  onRanks,
  onTitles,
}: {
  profile: Profile;
  onRanks: () => void;
  onTitles: () => void;
}) {
  return (
    <Panel className="playerBox">
      <div className="rankInfo" id="status">
        <div className="rankTop">
          <Btn className="rankGlyph" tip={`Emblema do Rank ${p.rankName}`} onClick={onRanks}>
            <Emblem rank={p.rank} frame={p.frame} />
          </Btn>
          <div className="playerName">
            <div className="rankLabel">
              Rank {p.rankName} · {p.rankClass}
            </div>
            <h1 className={p.nameEffect ? 'shine' : ''}>{p.name}</h1>
            {p.title ? (
              <Btn className="equipped" onClick={onTitles}>
                {p.title}
              </Btn>
            ) : (
              <Btn className="link" onClick={onTitles}>
                Escolher título
              </Btn>
            )}
          </div>
        </div>
        <div className="experience">
          <Row>
            <strong>Nível {p.level}</strong>
            <Mut>
              {p.levelXp} / {XP_PER_LEVEL} XP
            </Mut>
          </Row>
          <div className="bar">
            <i style={{ width: `${p.levelXp / 4}%` }} />
          </div>
          <Mut>
            Faltam {p.xpToNextLevel} XP para o nível {p.level + 1}
          </Mut>
        </div>
        <div className="bio">
          <Line label="XP acumulado" value={p.totalXp.toLocaleString('pt-BR')} />
          <Line label="Início" value={fmt(p.since, true)} />
          {p.nextRank ? (
            <Line label="Próximo Rank" value={`${p.nextRank.name} · Nível ${p.nextRank.level}`} />
          ) : (
            <Line label="Rank máximo" value={RANKS[p.rank]} />
          )}
        </div>
        <Btn className="link ranksLink" onClick={onRanks}>
          Ver todos os Ranks
          <Icon name="next" />
        </Btn>
      </div>
    </Panel>
  );
}

/** Lateral "Atributos" (`short` da V8): total de cada atributo; clicar abre os pontos dele. */
export function AttributesShort({
  attributes,
  onOpen,
  onAll,
}: {
  attributes: Profile['attributes'];
  onOpen: (key: string) => void;
  onAll: () => void;
}) {
  return (
    <Panel
      title="Atributos"
      icon="stats"
      className="pointsBox"
      tools={<IconButton icon="next" tip="Ver atributos" onClick={onAll} />}
    >
      {ATTRIBUTES.map((a) => (
        <Btn key={a.key} className={`attrLine attr-${a.key}`} onClick={() => onOpen(a.key)}>
          <Icon name={a.key} />
          <b>{a.label}</b>
          <span>{a.name}</span>
          <strong>{attributes[a.key]}</strong>
        </Btn>
      ))}
    </Panel>
  );
}
