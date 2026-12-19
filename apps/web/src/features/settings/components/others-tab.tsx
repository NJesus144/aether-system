'use client';

/**
 * Aba Outros das Configurações (`settings(4)` e `dict` da V8): tipos de atividade e motivos de
 * impedimento. Renomear e arquivar no lugar de excluir.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Icon } from '@/components/aether/icons';
import { Btn, Buttons, Field, Fold, Minor, Mut } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { useCatalog } from '@/features/player/hooks';
import { getErrorMessage } from '@/lib/errors';
import type { DictionaryKind } from '../api';
import { useArchiveDictionaryItem, useSaveDictionaryItem } from '../hooks';
import { dictionaryFormSchema, NAME_MAX, type DictionaryFormValues } from '../schema';

type Ui = ReturnType<typeof useAetherUi>;
interface Item {
  id: number;
  name: string;
  archived: boolean;
}

const TITLES: Record<DictionaryKind, { fold: string; dialog: string }> = {
  types: { fold: 'Tipos de atividade', dialog: 'Tipo de atividade' },
  reasons: { fold: 'Motivos de impedimento', dialog: 'Impedimento' },
};

export function OthersTab({ back }: { back: () => void }) {
  const ui = useAetherUi();
  const catalog = useCatalog();
  if (catalog.isError) return <p>{getErrorMessage(catalog.error)}</p>;
  if (!catalog.data) return <p>Carregando…</p>;
  const lists: Array<[DictionaryKind, Item[]]> = [
    ['types', catalog.data.types],
    ['reasons', catalog.data.reasons],
  ];
  return (
    <>
      {lists.map(([kind, items], i) => (
        <Fold key={kind} name={TITLES[kind].fold} open={i === 0}>
          {items.map((item) => (
            <Btn key={item.id} className="list" onClick={() => openEditor(ui, kind, back, item.id)}>
              {item.name}
              {item.archived && <Mut>Arquivado</Mut>}
              <Icon name="edit" />
            </Btn>
          ))}
          <Minor onClick={() => openEditor(ui, kind, back)}>Adicionar</Minor>
        </Fold>
      ))}
    </>
  );
}

function openEditor(ui: Ui, kind: DictionaryKind, back: () => void, id?: number): void {
  ui.openDialog({
    title: TITLES[kind].dialog,
    body: <DictionaryEditor kind={kind} id={id} back={back} />,
  });
}

function DictionaryEditor({
  kind,
  id,
  back,
}: {
  kind: DictionaryKind;
  id?: number;
  back: () => void;
}) {
  const catalog = useCatalog();
  if (!catalog.data)
    return <p>{catalog.isError ? getErrorMessage(catalog.error) : 'Carregando…'}</p>;
  const item = (kind === 'types' ? catalog.data.types : catalog.data.reasons).find(
    (x) => x.id === id,
  );
  return <DictionaryForm kind={kind} item={item} back={back} />;
}

function DictionaryForm({
  kind,
  item,
  back,
}: {
  kind: DictionaryKind;
  item?: Item;
  back: () => void;
}) {
  const ui = useAetherUi();
  const save = useSaveDictionaryItem(kind);
  const archive = useArchiveDictionaryItem(kind);
  const { register, handleSubmit } = useForm<DictionaryFormValues>({
    resolver: zodResolver(dictionaryFormSchema),
    defaultValues: { name: item?.name ?? '' },
  });

  async function submit(form: DictionaryFormValues) {
    try {
      await save.mutateAsync({ id: item?.id, name: form.name });
      back();
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  async function toggleArchive() {
    if (!item) return;
    try {
      await archive.mutateAsync({ id: item.id, archived: !item.archived });
      back();
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(submit, () => ui.fail('Informe o nome.'))}>
      <Field name="Nome">
        <input id="label" type="text" maxLength={NAME_MAX} {...register('name')} />
      </Field>
      <Buttons>
        <button className="primary" type="submit" disabled={save.isPending}>
          Salvar
        </button>
        {item && (
          <Minor onClick={() => void toggleArchive()}>
            {item.archived ? 'Reativar' : 'Arquivar'}
          </Minor>
        )}
        <Minor onClick={back}>Voltar</Minor>
      </Buttons>
    </form>
  );
}
