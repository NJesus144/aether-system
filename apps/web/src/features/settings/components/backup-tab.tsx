'use client';

/**
 * Aba Backup das Configurações (`backupPanel` e `openFile` de backup.js da V8): exportar JSON, CSV e
 * Markdown, ver o último backup e restaurar um JSON com resumo e confirmação.
 */
import { Buttons, Fold, Line, Minor, Primary } from '@/components/aether/primitives';
import { useAetherUi } from '@/components/aether/ui-provider';
import { usePlayer } from '@/features/player/hooks';
import { pickFile, saveFile } from '@/lib/download';
import { ApiError, getErrorMessage } from '@/lib/errors';
import type { BackupSummary } from '../api';
import {
  BackupFileError,
  checkBackupSize,
  exportFileName,
  parseBackupText,
  type ExportKind,
} from '../backup-file';
import { useBackupStatus, useExportBackup, usePreviewBackup, useRestoreBackup } from '../hooks';

type Ui = ReturnType<typeof useAetherUi>;

const dateTime = (iso: string) => new Date(iso).toLocaleString('pt-BR');

/** Erros do arquivo dizem o que está errado e em qual registro: a mensagem vem da API. */
function backupErrorMessage(error: unknown): string {
  if (error instanceof BackupFileError) return error.message;
  if (error instanceof ApiError && error.code.startsWith('BACKUP_')) return error.message;
  return getErrorMessage(error);
}

export function BackupTab({ back }: { back: () => void }) {
  const ui = useAetherUi();
  const status = useBackupStatus();
  const player = usePlayer();
  const exporter = useExportBackup();
  const preview = usePreviewBackup();

  async function download(kind: ExportKind) {
    const today = player.data?.today;
    if (!today) return;
    try {
      saveFile(await exporter.mutateAsync(kind), exportFileName(today, kind));
    } catch (error) {
      ui.fail(getErrorMessage(error));
    }
  }

  function restore() {
    pickFile('.json,application/json', async (file) => {
      try {
        checkBackupSize(file.size);
        const body = parseBackupText(await file.text());
        const summary = await preview.mutateAsync(body);
        // O jogador pode ter fechado as Configurações enquanto o arquivo era lido.
        if (!ui.isDialogOpen()) return;
        openConfirm(ui, body, summary, back);
      } catch (error) {
        ui.fail(backupErrorMessage(error));
      }
    });
  }

  const last = status.isError
    ? getErrorMessage(status.error)
    : !status.data
      ? 'Carregando…'
      : status.data.lastBackupAt
        ? dateTime(status.data.lastBackupAt)
        : 'Nenhum';
  const busy = exporter.isPending || preview.isPending;

  return (
    <>
      <Line label="Último backup" value={last} />
      <Buttons>
        <Minor onClick={() => void download('json')} disabled={busy}>
          Exportar JSON
        </Minor>
        <Minor onClick={restore} disabled={busy}>
          Restaurar
        </Minor>
      </Buttons>
      <Fold name="Outros formatos">
        <Buttons>
          <Minor onClick={() => void download('csv')} disabled={busy}>
            Quests e sessões em CSV
          </Minor>
          <Minor onClick={() => void download('md')} disabled={busy}>
            Reflexões em Markdown
          </Minor>
        </Buttons>
      </Fold>
    </>
  );
}

function openConfirm(
  ui: Ui,
  body: Record<string, unknown>,
  summary: BackupSummary,
  back: () => void,
): void {
  ui.openDialog({
    title: 'Restaurar backup',
    body: <RestoreConfirm body={body} summary={summary} back={back} />,
  });
}

function RestoreConfirm({
  body,
  summary,
  back,
}: {
  body: Record<string, unknown>;
  summary: BackupSummary;
  back: () => void;
}) {
  const ui = useAetherUi();
  const restore = useRestoreBackup();

  async function confirm() {
    try {
      await restore.mutateAsync(body);
      // Como a V8 (`location.reload`): a página inteira recomeça com o perfil restaurado. Sem isso,
      // o estado do cliente (ex.: os ids de eventos já tratados) seguiria com o perfil anterior.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign('/');
    } catch (error) {
      ui.fail(backupErrorMessage(error));
    }
  }

  return (
    <>
      <Line label="Perfil" value={summary.name} />
      <Line label="Quests · sessões" value={`${summary.quests} · ${summary.sessions}`} />
      <Line label="Conquistas" value={summary.achievements} />
      <Line
        label="Progresso"
        value={`${summary.xp} XP · Nível ${summary.level} · Rank ${summary.rank}`}
      />
      <Line label="Exportado em" value={dateTime(summary.exportedAt)} />
      <p>
        O perfil inteiro será substituído: quests, sessões, conquistas, preferências e a sessão em
        curso. Exporte uma cópia antes de continuar.
      </p>
      <Buttons>
        <Minor onClick={back} disabled={restore.isPending || restore.isSuccess}>
          Cancelar
        </Minor>
        <Primary onClick={() => void confirm()} disabled={restore.isPending || restore.isSuccess}>
          Confirmar restauração
        </Primary>
      </Buttons>
    </>
  );
}
