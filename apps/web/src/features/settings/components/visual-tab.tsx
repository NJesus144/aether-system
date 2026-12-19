'use client';

/** Aba Visual das Configurações (`settings(1)` da V8): nome de exibição, movimento e cenário. */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Buttons, Field } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { type Player } from '@/features/player/api';
import { useUpdatePlayer } from '@/features/player/hooks';
import { getErrorMessage } from '@/lib/errors';
import {
  BACKGROUNDS,
  MOTIONS,
  NAME_INVALID,
  visualSettingsSchema,
  type VisualSettingsValues,
} from '../visual';

export function VisualTab({ player }: { player: Player }) {
  const ui = useAetherUi();
  const update = useUpdatePlayer();
  const { register, handleSubmit } = useForm<VisualSettingsValues>({
    resolver: zodResolver(visualSettingsSchema),
    defaultValues: {
      name: player.name,
      // A API guarda só "reduzido ou não": Reduzido e Desativado se comportam igual.
      motion: player.reducedMotion ? '1' : '0',
      background: String(player.background),
    },
  });

  async function save(form: VisualSettingsValues) {
    const reducedMotion = form.motion !== '0';
    const background = Number(form.background);
    try {
      await update.mutateAsync({
        // Nome vazio vira "Jogador", como na V8.
        name: form.name.trim() || 'Jogador',
        reducedMotion,
        background,
      });
      ui.setFlags({ still: reducedMotion, bg: background });
      ui.closeDialog();
      ui.toast('Aparência atualizada');
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(save, () => ui.fail(NAME_INVALID))}>
      <Field name="Nome de exibição">
        <input id="player" type="text" maxLength={38} {...register('name')} />
      </Field>
      <Field name="Movimento">
        <select id="motion" {...register('motion')}>
          {MOTIONS.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </Field>
      <Field name="Cenário">
        <select id="bg" {...register('background')}>
          {BACKGROUNDS.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </Field>
      <Buttons>
        <button className="primary" type="submit" disabled={update.isPending}>
          Salvar
        </button>
      </Buttons>
    </form>
  );
}
