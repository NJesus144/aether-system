'use client';

/**
 * Aba Categorias das Configurações (`settings(2)` e `catEdit` da V8): lista com o tempo de cada
 * categoria, editor (nome, cor, ícone), arquivar/reativar e o histórico de tempo.
 */
import { CATEGORY_ICONS, DEFAULT_CATEGORY_COLOR, dur } from '@aether/domain';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Icon, type IconName, iconPaths } from '@/components/aether/icons';
import { Btn, Buttons, Field, Fields, Fold, Minor, Mut } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { SessionRow } from '@/features/focus/components/sessions';
import { useFocusSessions } from '@/features/focus/hooks';
import type { FocusSession } from '@/features/focus/api';
import { type Catalog } from '@/features/player/api';
import { useCatalog } from '@/features/player/hooks';
import { getErrorMessage } from '@/lib/errors';
import { useArchiveCategory, useSaveCategory } from '../hooks';
import { categoryFormSchema, NAME_MAX, type CategoryFormValues } from '../schema';

type Category = Catalog['categories'][number];
type Ui = ReturnType<typeof useAetherUi>;

export interface CategoryNav {
  /** Volta para a aba Categorias. */
  back: () => void;
  /** Abre o detalhe de um registro de foco (disponível dentro do FocusProvider). */
  openSession?: (session: FocusSession) => void;
}

const iconOf = (name: string): IconName => (name in iconPaths ? (name as IconName) : 'skill');

export function CategoriesTab({ nav }: { nav: CategoryNav }) {
  const ui = useAetherUi();
  const catalog = useCatalog();
  if (catalog.isError) return <p>{getErrorMessage(catalog.error)}</p>;
  if (!catalog.data) return <p>Carregando…</p>;
  return (
    <>
      <Buttons>
        <Minor onClick={() => openCategoryEditor(ui, nav)}>+ Categoria</Minor>
      </Buttons>
      {catalog.data.categories.map((category) => (
        <Btn
          key={category.id}
          className="list"
          onClick={() => openCategoryEditor(ui, nav, category.id)}
        >
          <Icon name={iconOf(category.icon)} />
          {category.name}
          <Mut>{category.archived ? 'Arquivada' : dur(category.focusSeconds)}</Mut>
        </Btn>
      ))}
    </>
  );
}

function openCategoryEditor(ui: Ui, nav: CategoryNav, id?: number): void {
  ui.openDialog({ title: 'Categoria', body: <CategoryEditor id={id} nav={nav} /> });
}

function CategoryEditor({ id, nav }: { id?: number; nav: CategoryNav }) {
  const catalog = useCatalog();
  if (!catalog.data)
    return <p>{catalog.isError ? getErrorMessage(catalog.error) : 'Carregando…'}</p>;
  const category = catalog.data.categories.find((c) => c.id === id);
  return <CategoryForm category={category} nav={nav} />;
}

function CategoryForm({ category, nav }: { category?: Category; nav: CategoryNav }) {
  const ui = useAetherUi();
  const save = useSaveCategory();
  const archive = useArchiveCategory();
  const { register, handleSubmit } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: category?.name ?? '',
      color: category?.color ?? DEFAULT_CATEGORY_COLOR,
      icon: (category?.icon ?? 'skill') as CategoryFormValues['icon'],
    },
  });

  async function submit(form: CategoryFormValues) {
    try {
      await save.mutateAsync({ id: category?.id, body: form });
      nav.back();
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  async function toggleArchive() {
    if (!category) return;
    try {
      await archive.mutateAsync({ id: category.id, archived: !category.archived });
      nav.back();
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  return (
    <>
      <form noValidate onSubmit={handleSubmit(submit, () => ui.fail('Dê um nome à categoria.'))}>
        <Field name="Nome">
          <input id="catName" type="text" maxLength={NAME_MAX} {...register('name')} />
        </Field>
        <Fields>
          <Field name="Cor">
            <input id="color" type="color" {...register('color')} />
          </Field>
          <Field name="Ícone">
            <select id="ico" {...register('icon')}>
              {CATEGORY_ICONS.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </Fields>
        <Buttons>
          <button className="primary" type="submit" disabled={save.isPending}>
            Salvar
          </button>
          {category ? (
            <Minor onClick={() => void toggleArchive()}>
              {category.archived ? 'Reativar' : 'Arquivar'}
            </Minor>
          ) : (
            <Minor onClick={nav.back}>Voltar</Minor>
          )}
        </Buttons>
      </form>
      {category && <CategoryHistory id={category.id} openSession={nav.openSession} />}
    </>
  );
}

function CategoryHistory({
  id,
  openSession,
}: {
  id: number;
  openSession?: (session: FocusSession) => void;
}) {
  const sessions = useFocusSessions({ categoryId: id });
  const list = sessions.data ?? [];
  return (
    <Fold name="Histórico">
      {list.length ? (
        list.map((session) => (
          <SessionRow key={session.id} session={session} onOpen={(s) => openSession?.(s)} />
        ))
      ) : (
        <Mut>{sessions.isPending ? 'Carregando…' : 'Sem tempo.'}</Mut>
      )}
    </Fold>
  );
}
