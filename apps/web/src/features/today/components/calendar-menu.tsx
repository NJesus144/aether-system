'use client';

import { isValidDate } from '@aether/domain';
import { useState } from 'react';
import { Buttons, Field, Fold, Minor, Primary } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import type { DayKey } from '@/features/quests/api';

/** `calendarMenu` da V8: ir para uma data, amanhã ou as quests sem data. */
export function CalendarMenu({
  current,
  tomorrow,
  onChoose,
}: {
  current: string;
  tomorrow: string;
  onChoose: (day: DayKey) => void;
}) {
  const { closeDialog, fail } = useAetherUi();
  const [date, setDate] = useState(current);

  const choose = (day: DayKey) => {
    closeDialog();
    onChoose(day);
  };

  return (
    <>
      <Field name="Ir para a data">
        <input id="jump" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Buttons>
        <Primary
          onClick={() =>
            isValidDate(date) ? choose(date) : fail('Escolha uma data entre os anos 2000 e 2099.')
          }
        >
          Abrir dia
        </Primary>
        <Minor onClick={() => choose(tomorrow)}>Amanhã</Minor>
        <Minor onClick={() => choose(null)}>Sem data</Minor>
      </Buttons>
      {/* Etapa 3: lista de recorrências. */}
      <Fold name="Recorrências">
        <p>Nenhuma série.</p>
      </Fold>
    </>
  );
}
