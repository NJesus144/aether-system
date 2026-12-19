import { expect, test, type Page } from '@playwright/test';
import {
  completeQuest,
  createQuest,
  enter,
  resetDb,
  settleProgress,
  today,
} from './support/aether';

/**
 * Configurações → Visual e Sons. O áudio real não é verificado: uma Web Audio simulada registra
 * cada `start` (arquivo e hora) e os testes conferem o que o app pediu para tocar.
 */

interface Started {
  file: string;
  at: number;
}

const fakeAudio = () => {
  const started: Array<{ file: string; at: number }> = [];
  (window as unknown as { __started: typeof started }).__started = started;
  // Cada download de som leva o nome do arquivo junto, para o `start` saber o que toca.
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const response = await realFetch(input, init);
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes('/sons/')) return response;
    const buffer = (await response.arrayBuffer()) as ArrayBuffer & { file?: string };
    buffer.file = url.split('/').pop();
    return { ok: response.ok, arrayBuffer: async () => buffer } as Response;
  };
  class FakeAudioContext {
    state = 'running';
    destination = {};
    get currentTime() {
      return performance.now() / 1000;
    }
    createGain() {
      return { gain: { value: 1, setTargetAtTime() {} }, connect() {} };
    }
    createBufferSource() {
      return {
        buffer: null as { file: string } | null,
        onended: null,
        connect() {},
        stop() {},
        start(at: number) {
          started.push({ file: this.buffer!.file, at });
        },
      };
    }
    async decodeAudioData(data: ArrayBuffer & { file?: string }) {
      return { duration: 1, file: data.file ?? '' };
    }
    async resume() {}
    async close() {}
  }
  (window as unknown as { AudioContext: unknown }).AudioContext = FakeAudioContext;
};

const started = (page: Page) =>
  page.evaluate(() => (window as unknown as { __started: Started[] }).__started);

const files = async (page: Page) => (await started(page)).map((s) => s.file);

const dialog = (page: Page) => page.getByRole('dialog');

async function openSettings(page: Page, tab: 'Foco' | 'Visual' | 'Sons') {
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  await dialog(page).getByRole('button', { name: tab, exact: true }).click();
}

async function openSounds(page: Page) {
  await page.getByRole('button', { name: 'Sons', exact: true }).click();
  await expect(dialog(page).locator('#soundBoard')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await resetDb();
  await page.addInitScript(fakeAudio);
});

test('Visual: o nome novo aparece em Hoje e no Perfil, e nome vazio vira "Jogador"', async ({
  page,
}) => {
  await enter(page);
  await openSettings(page, 'Visual');
  await expect(dialog(page).getByLabel('Nome de exibição')).toHaveAttribute('maxlength', '38');
  await dialog(page).getByLabel('Nome de exibição').fill('Aurora');
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Aurora' })).toBeVisible();

  await page.getByRole('button', { name: 'Perfil' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Aurora' })).toBeVisible();

  await openSettings(page, 'Visual');
  await dialog(page).getByLabel('Nome de exibição').fill('   ');
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Jogador' })).toBeVisible();
});

test('Visual: "Noite sem ondas" põe bg2, para de desenhar as ondas e continua depois de recarregar', async ({
  page,
}) => {
  await enter(page);
  await expect(page.locator('body')).toHaveClass(/bg0/);
  await openSettings(page, 'Visual');
  await dialog(page).getByLabel('Cenário').selectOption({ label: 'Noite sem ondas' });
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.locator('body')).toHaveClass(/bg2/);

  const blank = () =>
    page.evaluate(() => {
      const canvas = document.querySelector('canvas')!;
      const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
      return data.every((v) => v === 0);
    });
  await expect.poll(blank).toBe(true);

  await page.reload();
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  await expect(page.locator('body')).toHaveClass(/bg2/);
  await openSettings(page, 'Visual');
  await expect(dialog(page).getByLabel('Cenário')).toHaveValue('2');

  // Voltar para as ondas azuis desenha de novo.
  await dialog(page).getByLabel('Cenário').selectOption({ label: 'Ondas azuis' });
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('body')).toHaveClass(/bg0/);
  await expect.poll(blank).toBe(false);
});

test('Visual: Movimento "Reduzido" põe a classe still e a escolha persiste', async ({ page }) => {
  await enter(page);
  await expect(page.locator('body')).not.toHaveClass(/still/);
  await openSettings(page, 'Visual');
  await dialog(page).getByLabel('Movimento').selectOption({ label: 'Reduzido' });
  await dialog(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('body')).toHaveClass(/still/);

  await page.reload();
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  await expect(page.locator('body')).toHaveClass(/still/);
  await openSettings(page, 'Visual');
  await expect(dialog(page).getByLabel('Movimento')).toHaveValue('1');
});

test('Sons: na primeira abertura o geral está desligado e o volume em 65%', async ({ page }) => {
  await enter(page);
  await openSounds(page);
  await expect(dialog(page).getByRole('heading', { name: 'Configurações' })).toBeVisible();
  await expect(dialog(page).getByLabel('Sons do sistema')).not.toBeChecked();
  await expect(dialog(page).getByLabel('Volume')).toHaveValue('65');
  await expect(dialog(page).locator('#fxValue')).toHaveText('65%');
  await expect(dialog(page).locator('#fxStatus')).toHaveText(
    'As prévias funcionam mesmo com os sons do sistema desligados.',
  );
  // Grupo Progresso: seis eventos, com XP e Nível em duas amostras.
  await expect(dialog(page).locator('.fxRow')).toHaveCount(6);
  await expect(dialog(page).locator('[data-listen]')).toHaveCount(8);
  await expect(dialog(page).getByLabel('Ganho de XP', { exact: true })).toBeChecked();
});

test('Sons: o botão de som do cabeçalho abre a aba Sons e a engrenagem abre a aba Foco', async ({
  page,
}) => {
  await enter(page);
  await page.getByRole('button', { name: 'Sons', exact: true }).click();
  await expect(dialog(page).getByRole('button', { name: 'Sons', exact: true })).toHaveClass(/on/);
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  await expect(dialog(page).getByRole('button', { name: 'Foco', exact: true })).toHaveClass(/on/);
});

test('Sons: as escolhas são salvas na hora e continuam depois de recarregar', async ({ page }) => {
  await enter(page);
  await openSounds(page);
  await dialog(page).getByLabel('Sons do sistema').check();
  await dialog(page).getByRole('radio', { name: 'Pulso' }).check();
  await dialog(page).getByLabel('Ganho de XP', { exact: true }).uncheck();
  await dialog(page).getByRole('button', { name: 'Interface', exact: true }).click();
  await dialog(page).getByLabel('Navegar', { exact: true }).uncheck();
  await dialog(page).getByLabel('Volume').fill('40');
  await expect(dialog(page).locator('#fxValue')).toHaveText('40%');
  // O volume é gravado quando o jogador para de mexer.
  await expect
    .poll(
      async () =>
        ((await (await page.request.get('/api/player')).json()) as { volume: number }).volume,
    )
    .toBe(40);

  await page.reload();
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  await openSounds(page);
  await expect(dialog(page).getByLabel('Sons do sistema')).toBeChecked();
  await expect(dialog(page).getByLabel('Volume')).toHaveValue('40');
  await expect(dialog(page).getByRole('radio', { name: 'Pulso' })).toBeChecked();
  await expect(dialog(page).getByLabel('Ganho de XP', { exact: true })).not.toBeChecked();
  await dialog(page).getByRole('button', { name: 'Interface', exact: true }).click();
  await expect(dialog(page).getByLabel('Navegar', { exact: true })).not.toBeChecked();
  await expect(dialog(page).getByLabel('Abrir painel', { exact: true })).toBeChecked();

  const player = (await (await page.request.get('/api/player')).json()) as {
    soundOn: boolean;
    soundPrefs: { off: number[]; picks: Record<string, number> };
  };
  expect(player.soundOn).toBe(true);
  expect(player.soundPrefs).toEqual({ off: [1, 19], picks: { '1': 2, '3': 3 } });
});

test('Sons: ouvir toca a prévia mesmo com o geral desligado; com volume 0 nada toca', async ({
  page,
}) => {
  await enter(page);
  await openSounds(page);
  await expect(dialog(page).getByLabel('Sons do sistema')).not.toBeChecked();
  const listen = dialog(page).getByRole('button', { name: 'Ouvir Concluir quest' });
  await listen.click();
  await expect(dialog(page).getByRole('button', { name: 'Parar Concluir quest' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(dialog(page).locator('#fxStatus')).toHaveText('15 / 22  ·  Concluir quest');
  expect((await started(page)).map((s) => s.file)).toEqual(['15-confirmar.mp3']);

  // Clicar de novo interrompe a prévia.
  await dialog(page).getByRole('button', { name: 'Parar Concluir quest' }).click();
  await expect(dialog(page).locator('#fxStatus')).toHaveText('Prévia interrompida.');

  await dialog(page).getByLabel('Volume').fill('0');
  await dialog(page).getByRole('button', { name: 'Ouvir Concluir quest' }).click();
  await expect(dialog(page).locator('#fxStatus')).toHaveText('Aumente o volume para ouvir.');
  expect(await started(page)).toHaveLength(1);
});

test('Sons: fechar o painel interrompe a prévia', async ({ page }) => {
  await enter(page);
  await openSounds(page);
  await dialog(page).getByRole('button', { name: 'Ouvir Concluir quest' }).click();
  await expect(dialog(page).locator('[data-listen].playing')).toHaveCount(1);
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();
  await openSounds(page);
  await expect(dialog(page).locator('[data-listen].playing')).toHaveCount(0);
});

test('com o geral ligado, concluir a quest toca confirmar e XP, nessa ordem e com 85 ms de atraso', async ({
  page,
  request,
}) => {
  await request.patch('/api/player', { data: { soundOn: true } });
  await createQuest(request, { title: 'Escrever o relatório', date: await today(request) });
  await enter(page);
  await page.getByRole('button', { name: 'Concluir Escrever o relatório' }).click();
  await expect(page.getByRole('button', { name: 'Desfazer Escrever o relatório' })).toBeVisible();

  const plays = await started(page);
  const confirm = plays.findIndex((s) => s.file === '15-confirmar.mp3');
  const xp = plays.findIndex((s) => s.file === '01-xp-cristal.mp3');
  expect(confirm).toBeGreaterThanOrEqual(0);
  expect(xp).toBeGreaterThan(confirm);
  expect(plays[xp].at - plays[confirm].at).toBeCloseTo(0.085, 3);
});

test('com o geral desligado, concluir a quest não toca nada', async ({ page, request }) => {
  await createQuest(request, { title: 'Escrever o relatório', date: await today(request) });
  await enter(page);
  await page.getByRole('button', { name: 'Concluir Escrever o relatório' }).click();
  await expect(page.getByRole('button', { name: 'Desfazer Escrever o relatório' })).toBeVisible();
  expect(await started(page)).toEqual([]);
});

test('com o evento "Navegar" desligado, trocar de tela não toca nada; ligado, toca', async ({
  page,
  request,
}) => {
  await request.patch('/api/player', {
    data: { soundOn: true, soundPrefs: { off: [19], picks: { '1': 1, '3': 3 } } },
  });
  await enter(page);
  await page.getByRole('button', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByRole('button', { name: 'Perfil' }).click();
  await expect(page).toHaveURL(/\/perfil/);
  await page.waitForTimeout(500);
  expect(await files(page)).not.toContain('19-navegar.mp3');

  await request.patch('/api/player', {
    data: { soundPrefs: { off: [], picks: { '1': 1, '3': 3 } } },
  });
  await page.reload();
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  // Toques de interface seguidos (fechar o aviso, navegar) são descartados: espera o intervalo.
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Hoje' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect
    .poll(async () => (await started(page)).map((s) => s.file))
    .toContain('19-navegar.mp3');
});

test('abrir e fechar um painel tocam, e o evento desligado fica em silêncio', async ({
  page,
  request,
}) => {
  await request.patch('/api/player', {
    data: { soundOn: true, soundPrefs: { off: [21], picks: { '1': 1, '3': 3 } } },
  });
  await enter(page);
  // As boas-vindas também abrem um painel: conta só o que vem depois.
  await page.waitForTimeout(500);
  const before = (await files(page)).filter((f) => f === '20-abrir.mp3').length;
  await page.getByRole('button', { name: 'Nova quest' }).click();
  await expect(dialog(page)).toBeVisible();
  await expect
    .poll(async () => (await files(page)).filter((f) => f === '20-abrir.mp3').length)
    .toBe(before + 1);
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();
  await expect(dialog(page)).toBeHidden();
  await page.waitForTimeout(500);
  expect(await files(page)).not.toContain('21-fechar.mp3');
});

test('concluir a quest que sobe de nível toca confirmar, XP (85 ms) e nível (410 ms), nessa ordem', async ({
  page,
  request,
}) => {
  await request.patch('/api/player', { data: { soundOn: true } });
  const day = await today(request);
  // Leva o jogador a menos de uma quest (20 XP) do nível 2 e deixa os eventos vistos.
  for (let i = 0; i < 40; i += 1) {
    const progress = (await (await request.get('/api/player/progress')).json()) as {
      level: number;
      xpToNextLevel: number;
    };
    expect(progress.level).toBe(1);
    if (progress.xpToNextLevel <= 20) break;
    const quest = await createQuest(request, { title: `Preparo ${i}`, date: day });
    await completeQuest(request, quest.id);
  }
  await settleProgress(request);
  await createQuest(request, { title: 'A quest do nível', date: day });
  await enter(page);
  await page.getByRole('button', { name: 'Concluir A quest do nível' }).click();
  await expect(page.getByRole('button', { name: 'Desfazer A quest do nível' })).toBeVisible();

  await expect.poll(async () => (await files(page)).includes('03-nivel-aurora.mp3')).toBe(true);
  const plays = await started(page);
  const at = (file: string) => plays.find((s) => s.file === file)!.at;
  const confirm = at('15-confirmar.mp3');
  expect(at('01-xp-cristal.mp3') - confirm).toBeCloseTo(0.085, 3);
  expect(at('03-nivel-aurora.mp3') - confirm).toBeCloseTo(0.41, 3);
});
