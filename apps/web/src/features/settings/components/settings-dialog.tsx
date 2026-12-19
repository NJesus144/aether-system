'use client';

/**
 * Diálogo de Configurações (`settings` de preferences.js da V8). Abas Foco (etapa 4), Categorias,
 * Metas e Outros (etapa 6), Visual e Sons (etapa 11) e Backup (etapa 12).
 */
import { WEEKDAYS } from '@aether/domain';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Buttons, Field, Fields, Tabs } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { GoalsTab } from '@/features/goals/components/goals-tab';
import { goalKeys } from '@/features/goals/hooks';
import { type FocusSession } from '@/features/focus/api';
import { type Player } from '@/features/player/api';
import { playerKeys, usePlayer, useUpdatePlayer } from '@/features/player/hooks';
import {
  focusSettingsSchema,
  SETTINGS_INVALID,
  type FocusSettingsValues,
} from '@/features/focus/schema';
import { MODE_NAMES } from '@/features/focus/format';
import { getErrorMessage } from '@/lib/errors';
import { SoundBoard } from '@/features/sound/components/sound-board';
import { BackupTab } from './backup-tab';
import { CategoriesTab } from './categories-tab';
import { OthersTab } from './others-tab';
import { VisualTab } from './visual-tab';

/** Abas na ordem da V8 (Sons fica entre Visual e Categorias). */
const TABS = ['Foco', 'Visual', 'Sons', 'Categorias', 'Metas', 'Outros', 'Backup'] as const;

const NUMBER_FIELDS = [
  ['focusMin', 'Personalizado · min', 1],
  ['shortBreakMin', 'Pausa curta · min', 1],
  ['longBreakMin', 'Pausa longa · min', 1],
  ['longBreakEvery', 'Sessões até pausa longa', 1],
  ['availableMin', 'Disponível por dia · min', 0],
  ['dailyGoalMin', 'Meta de foco diária · min', 0],
] as const;

/** Índices das abas (a ordem de exibição de `TABS`). */
export const SETTINGS_TAB = {
  focus: 0,
  visual: 1,
  sounds: 2,
  categories: 3,
  goals: 4,
  others: 5,
  backup: 6,
} as const;

export interface SettingsOptions {
  /** Abre o registro de foco (só existe dentro do FocusProvider): histórico das categorias. */
  openSession?: (session: FocusSession) => void;
}

type Ui = ReturnType<typeof useAetherUi>;

export function openSettings(ui: Ui, tab = 0, options: SettingsOptions = {}): void {
  ui.openDialog({
    title: 'Configurações',
    wide: true,
    body: <SettingsBody ui={ui} initialTab={tab} options={options} />,
  });
}

function SettingsBody({
  ui,
  initialTab,
  options,
}: {
  ui: Ui;
  initialTab: number;
  options: SettingsOptions;
}) {
  const [tab, setTab] = useState(initialTab);
  const player = usePlayer();
  // Os diálogos de edição voltam para a aba de onde saíram.
  const backTo = (index: number) => () => openSettings(ui, index, options);
  return (
    <>
      <Tabs labels={TABS} current={tab} onChange={setTab} />
      {tab === SETTINGS_TAB.sounds ? (
        <SoundBoard />
      ) : tab === SETTINGS_TAB.focus || tab === SETTINGS_TAB.visual ? (
        player.data ? (
          tab === SETTINGS_TAB.focus ? (
            <FocusSettings player={player.data} />
          ) : (
            <VisualTab player={player.data} />
          )
        ) : (
          <p>{player.isError ? getErrorMessage(player.error) : 'Carregando…'}</p>
        )
      ) : tab === SETTINGS_TAB.categories ? (
        <CategoriesTab
          nav={{ back: backTo(SETTINGS_TAB.categories), openSession: options.openSession }}
        />
      ) : tab === SETTINGS_TAB.goals ? (
        <GoalsTab back={backTo(SETTINGS_TAB.goals)} />
      ) : tab === SETTINGS_TAB.others ? (
        <OthersTab back={backTo(SETTINGS_TAB.others)} />
      ) : (
        <BackupTab back={backTo(SETTINGS_TAB.backup)} />
      )}
    </>
  );
}

function FocusSettings({ player }: { player: Player }) {
  const ui = useAetherUi();
  const update = useUpdatePlayer();
  const queryClient = useQueryClient();
  const { register, handleSubmit } = useForm<FocusSettingsValues>({
    resolver: zodResolver(focusSettingsSchema),
    defaultValues: {
      focusMode: String(player.focusMode),
      // Zero aparece vazio, como na V8.
      focusMin: String(player.focusMin || ''),
      shortBreakMin: String(player.shortBreakMin || ''),
      longBreakMin: String(player.longBreakMin || ''),
      longBreakEvery: String(player.longBreakEvery || ''),
      availableMin: String(player.availableMin || ''),
      dailyGoalMin: String(player.dailyGoalMin || ''),
      weekStart: String(player.weekStart),
      restDays: player.restDays.map(String),
    },
  });

  async function save(form: FocusSettingsValues) {
    try {
      await update.mutateAsync({
        focusMode: Number(form.focusMode),
        focusMin: Number(form.focusMin),
        shortBreakMin: Number(form.shortBreakMin),
        longBreakMin: Number(form.longBreakMin),
        longBreakEvery: Number(form.longBreakEvery),
        availableMin: Number(form.availableMin || 0),
        dailyGoalMin: Number(form.dailyGoalMin || 0),
        weekStart: Number(form.weekStart),
        restDays: form.restDays.map(Number),
      });
      // Mudar o início da semana realinha as metas (e o bônus delas no XP).
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: goalKeys.all }),
        queryClient.invalidateQueries({ queryKey: playerKeys.progress() }),
      ]);
      ui.closeDialog();
      ui.toast('Preferências salvas');
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(save, () => ui.fail(SETTINGS_INVALID))}>
      <Field name="Modo padrão">
        <select id="prefMode" {...register('focusMode')}>
          {MODE_NAMES.map((name, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </Field>
      <Fields>
        {NUMBER_FIELDS.map(([key, label, min], i) => (
          <Field key={key} name={label}>
            <input id={`n${i}`} type="number" min={min} max={1440} {...register(key)} />
          </Field>
        ))}
      </Fields>
      <Field name="Início da semana">
        <select id="firstDay" {...register('weekStart')}>
          {WEEKDAYS.map((day, i) => (
            <option key={day} value={i}>
              {day}
            </option>
          ))}
        </select>
      </Field>
      <Field name="Descansos planejados">
        <div className="dayChecks">
          {WEEKDAYS.map((day, i) => (
            <label key={day} className="tick">
              <input id={`rest${i}`} type="checkbox" value={i} {...register('restDays')} />
              {day}
            </label>
          ))}
        </div>
      </Field>
      <Buttons>
        <button className="primary" type="submit" disabled={update.isPending}>
          Salvar preferências
        </button>
      </Buttons>
    </form>
  );
}
