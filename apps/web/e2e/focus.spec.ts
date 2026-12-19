import { expect, test, type Page } from '@playwright/test';
import {
  clearFocus,
  controlClock,
  clearPlans,
  clearQuests,
  createQuest,
  enter,
  resetServerClock,
  sessionsOf,
  setServerClock,
  shift,
  short,
  today as apiToday,
} from './support/aether';

const MIN = 60_000;

test.beforeEach(async ({ request }) => {
  await resetServerClock(request);
  await clearQuests(request);
  await clearPlans();
  await clearFocus();
  await request.patch('/api/player', { data: { onboarded: true } });
});

test.afterEach(async ({ request }) => {
  await resetServerClock(request);
  await clearFocus();
  await clearQuests(request);
});

/** Linha da quest na lista (o botão de foco fica dentro dela). */
function row(page: Page, title: string) {
  return page.getByRole('button', { name: `Focar em ${title}` }).locator('..');
}

function metric(page: Page, label: string) {
  return page.getByText(label, { exact: true }).locator('..');
}

/** Abre o app com o relógio controlado (página e API andam juntas em `clock.advance`). */
async function open(page: Page, at?: number) {
  const clock = await controlClock(page, at);
  await enter(page);
  return clock;
}

test('iniciar o foco Clássico: "Em concentração", os dígitos descem de 25:00 e a linha mostra EM FOCO', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Implementar busca híbrida', date: day });
  const clock = await open(page);

  await expect(page.getByText('25:00', { exact: true })).toBeVisible();
  await expect(page.getByText('Pronto para começar')).toBeVisible();
  await page.getByRole('button', { name: 'Iniciar foco' }).click();

  await expect(page.getByText(/^Em concentração · /)).toBeVisible();
  await expect(row(page, 'Implementar busca híbrida').getByText('Em foco')).toBeVisible();
  await clock.advance(2000);
  await expect(page.getByText('24:58', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
});

test('pausar e retomar: o tempo pausado não entra no tempo efetivo; encerrar antes do limite marca como interrompida', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Estudar redes', date: day });
  const clock = await open(page);
  await page.getByRole('button', { name: 'Focar em Estudar redes' }).click();
  await expect(page.getByText(/^Em concentração · /)).toBeVisible();

  await clock.advance(MIN);
  await page.getByRole('button', { name: 'Pausar' }).click();
  await expect(page.getByText('Pausado · 1min', { exact: true })).toBeVisible();
  await expect(row(page, 'Estudar redes').getByText('Pausada')).toBeVisible();
  await clock.advance(5 * MIN);
  await expect(page.getByText('24:00', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Retomar' }).click();
  await clock.advance(MIN);
  await expect(page.getByText('23:00', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Encerrar', exact: true }).click();
  const result = page.getByRole('dialog', { name: 'Sessão encerrada' });
  await expect(result.getByText('A quest continua aberta.')).toBeVisible();
  await expect(result.getByText('2min', { exact: true })).toBeVisible();

  const [session] = await sessionsOf(request, `questId=${quest.id}`);
  expect(session).toMatchObject({ effectiveSec: 120, pausedSec: 300, interrupted: true });
});

test('recarregar com o foco rodando: depois das boas-vindas aparece "Sessão recuperada", pausada no último checkpoint', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Revisar contrato', date: day });
  const clock = await open(page);
  await page.getByRole('button', { name: 'Iniciar foco' }).click();
  await expect(page.getByText(/^Em concentração · /)).toBeVisible();
  await clock.advance(30_000);
  await expect(page.getByText('24:30', { exact: true })).toBeVisible();
  // O checkpoint dos 30 s foi confirmado pela API.
  const runOf = async () =>
    (
      (await (await request.get('/api/focus/run')).json()) as {
        run: { startedAt: string; checkpointAt: string } | null;
      }
    ).run;
  await expect
    .poll(async () => {
      const run = await runOf();
      return run && Date.parse(run.checkpointAt) - Date.parse(run.startedAt);
    })
    .toBe(30_000);

  // O app some sem avisar (sem checkpoint nem beacon) e o jogador volta 10 min depois.
  await page.route('**/api/focus/run/checkpoint', (route) => route.abort());
  await page.evaluate(() => {
    navigator.sendBeacon = () => true;
  });
  const run = await runOf();
  await setServerClock(request, Date.parse(run!.checkpointAt) + 10 * MIN);

  await page.reload();
  const welcome = page.getByRole('dialog', { name: /Aviso/ });
  await welcome.getByRole('button', { name: 'Acessar painel' }).click();
  const recovered = page.getByRole('dialog', { name: 'Sessão recuperada' });
  await expect(recovered.getByText('Revisar contrato')).toBeVisible();
  // Só até o último checkpoint: os 10 min fora do app não contam.
  await expect(recovered.getByText('30s', { exact: true })).toBeVisible();
  await expect(recovered.getByRole('button', { name: 'Retomar' })).toBeVisible();
  await expect(recovered.getByRole('button', { name: 'Corrigir' })).toBeVisible();
  expect(await runOf()).toMatchObject({ resumedAt: null });

  await recovered.getByRole('button', { name: 'Encerrar', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Sessão encerrada' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Iniciar foco' })).toBeVisible();
  const [session] = await sessionsOf(request, `questId=${quest.id}`);
  expect(session).toMatchObject({ effectiveSec: 30, interrupted: true });
});

test('dois pedidos de encerrar ao mesmo tempo gravam uma sessão só', async ({ request }) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Clique duplo', date: day });
  const at = Date.now();
  await setServerClock(request, at);
  expect(
    (await request.post('/api/focus/run', { data: { questId: quest.id, mode: 0 } })).ok(),
  ).toBe(true);
  await setServerClock(request, at + 5 * MIN);

  const responses = await Promise.all(
    Array.from({ length: 4 }, () => request.post('/api/focus/run/finish', { data: {} })),
  );
  expect(responses.map((response) => response.status()).sort()).toEqual([200, 404, 404, 404]);
  const sessions = await sessionsOf(request, `questId=${quest.id}`);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({ effectiveSec: 300, interrupted: true });
});

test('B5: trocar de quest mantém o relógio, salva a anterior como não interrompida e a nova fica EM FOCO', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const first = await createQuest(request, { title: 'Escrever capítulo', date: day });
  await createQuest(request, { title: 'Responder e-mails', date: day });
  const clock = await open(page);
  await page.getByRole('button', { name: 'Focar em Escrever capítulo' }).click();
  await expect(row(page, 'Escrever capítulo').getByText('Em foco')).toBeVisible();
  await clock.advance(MIN);

  await page.getByRole('button', { name: 'Opções da sessão' }).click();
  await page
    .getByRole('dialog', { name: 'Sessão atual' })
    .getByRole('button', { name: 'Trocar tarefa' })
    .click();
  await page
    .getByRole('dialog', { name: 'Escolher quest' })
    .getByRole('button', { name: /Responder e-mails/ })
    .click();
  const confirm = page.getByRole('dialog', { name: 'Trocar de quest' });
  await expect(
    confirm.getByText('Salvar o tempo atual e selecionar Responder e-mails?'),
  ).toBeVisible();
  await confirm.getByRole('button', { name: 'Trocar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await expect(row(page, 'Responder e-mails').getByText('Em foco')).toBeVisible();
  await expect(row(page, 'Escrever capítulo').getByText('Em foco')).toHaveCount(0);
  // O relógio não voltou a 25:00: continua de onde estava.
  await expect(page.getByText('24:00', { exact: true })).toBeVisible();
  await clock.advance(1000);
  await expect(page.getByText('23:59', { exact: true })).toBeVisible();

  const sessions = await sessionsOf(request, `questId=${first.id}`);
  expect(sessions).toHaveLength(1);
  expect(sessions[0]).toMatchObject({ effectiveSec: 60, interrupted: false, plannedSec: 1500 });
});

test('no limite (relógio controlado) a sessão é concluída, a quest continua aberta e o ciclo avança', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Ler artigo', date: day });
  const clock = await open(page);
  await page.getByRole('button', { name: 'Iniciar foco' }).click();
  await expect(page.getByText(/^Em concentração · /)).toBeVisible();

  await clock.advance(25 * MIN + 1000);
  const result = page.getByRole('dialog', { name: 'Tempo concluído' });
  await expect(result.getByText('25min', { exact: true })).toBeVisible();
  await expect(result.getByText('A quest continua aberta.')).toBeVisible();
  await result.getByRole('button', { name: 'Continuar' }).click();

  await expect(page.getByRole('button', { name: 'Concluir Ler artigo' })).toBeVisible();
  const [session] = await sessionsOf(request, `questId=${quest.id}`);
  expect(session).toMatchObject({ effectiveSec: 1500, interrupted: false });
  const state = (await (await request.get('/api/focus/run')).json()) as {
    cycle: number;
    run: unknown;
  };
  expect(state).toMatchObject({ cycle: 1, run: null });
});

test('tempo manual que coincide com outra sessão mostra o conflito no diálogo e nada é gravado', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Treino de força', date: day });
  const saved = await request.post('/api/focus/sessions', {
    data: { questId: quest.id, day, minutes: 30, start: '09:00' },
  });
  expect(saved.ok()).toBe(true);
  await open(page);

  await page.getByRole('button', { name: 'Tempo manual' }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar tempo' });
  await expect(dialog.getByLabel('Quest')).toHaveValue(String(quest.id));
  await dialog.getByLabel('Duração em minutos').fill('30');
  await dialog.getByText('Horário e observação').click();
  await dialog.getByLabel('Início opcional').fill('09:15');
  await dialog.getByRole('button', { name: 'Registrar tempo' }).click();

  await expect(
    dialog.getByText(
      'O horário coincide com outra sessão ou excede o dia. Ajuste o início em Horário e observação.',
    ),
  ).toBeVisible();
  expect(await sessionsOf(request, `day=${day}`)).toHaveLength(1);
});

test('30 min manuais válidos somam 30 min ao Foco do resumo do dia', async ({ page, request }) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Organizar notas', date: day });
  await open(page);
  await expect(metric(page, 'Foco')).toContainText('0s');

  await page.getByRole('button', { name: 'Tempo manual' }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar tempo' });
  await dialog.getByLabel('Duração em minutos').fill('30');
  await dialog.getByRole('button', { name: 'Registrar tempo' }).click();
  await expect(dialog).toBeHidden();

  await expect(metric(page, 'Foco')).toContainText('30min');
  await expect(
    page.getByRole('button', { name: /^Organizar notas .* · 30min de foco$/ }),
  ).toBeVisible();
});

test('D7: a sessão que cruza a meia-noite vira duas, uma em cada dia, a tela mostra o novo dia e o relógio não para', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const next = shift(day, 1);
  // 23:59 do dia atual em São Paulo (fuso do app e dos testes).
  const beforeMidnight = Date.parse(`${day}T23:59:00-03:00`);
  await setServerClock(request, beforeMidnight);
  const quest = await createQuest(request, { title: 'Maratona de estudos', date: day });
  const clock = await open(page, beforeMidnight);
  await expect(
    page.getByRole('button', { name: new RegExp(`^Hoje · .* ${short(day)}$`) }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Iniciar foco' }).click();
  await expect(page.getByText(/^Em concentração · /)).toBeVisible();

  await clock.advance(90_000);
  await expect(
    page.getByRole('button', { name: new RegExp(`^Hoje · .* ${short(next)}$`) }),
  ).toBeVisible();
  await expect(page.getByText(/^Em concentração · /)).toBeVisible();
  const shown = await page
    .getByText(/^\d\d:\d\d$/)
    .first()
    .textContent();
  await clock.advance(2000);
  await expect(page.getByText(/^\d\d:\d\d$/).first()).not.toHaveText(shown ?? '');

  await page.getByRole('button', { name: 'Encerrar', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Sessão encerrada' })).toBeVisible();
  const before = await sessionsOf(request, `day=${day}`);
  const after = await sessionsOf(request, `day=${next}`);
  expect(before).toHaveLength(1);
  expect(after).toHaveLength(1);
  expect(before[0]).toMatchObject({ questId: quest.id, interrupted: false });
  expect(after[0]).toMatchObject({ questId: quest.id });
  expect(before[0].effectiveSec + after[0].effectiveSec).toBeGreaterThanOrEqual(90);
});

test('no Dashboard com foco ativo o cabeçalho mostra o tempo; clicar volta a Hoje', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Planejar sprint', date: day });
  await open(page);
  await page.getByRole('button', { name: 'Iniciar foco' }).click();
  await expect(page.getByText(/^Em concentração · /)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Voltar ao foco' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const navTime = page.getByRole('button', { name: 'Voltar ao foco' });
  await expect(navTime).toHaveText(/^2[45]:\d\d$/);
  await navTime.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Modo foco' })).toBeVisible();
});

test('no modo reduzido, Esc volta ao painel normal', async ({ page, request }) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Desenhar telas', date: day });
  await open(page);
  await page.getByRole('button', { name: 'Iniciar foco' }).click();
  await expect(page.getByText(/^Em concentração · /)).toBeVisible();

  await page.getByRole('button', { name: 'Modo reduzido' }).click();
  await expect(page.getByRole('button', { name: 'Sair do modo foco' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Missões diárias' })).toHaveCount(0);
  await expect(page.locator('body')).toHaveClass(/mini/);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Missões diárias' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sair do modo foco' })).toHaveCount(0);
});

test('Configurações → Foco: o modo padrão e os minutos do Personalizado valem no painel', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Escrever testes', date: day });
  await open(page);

  await page.getByRole('button', { name: 'Configurações' }).click();
  const dialog = page.getByRole('dialog', { name: 'Configurações' });
  await dialog.getByLabel('Modo padrão').selectOption('Personalizado');
  await dialog.getByLabel('Personalizado · min').fill('40');
  await dialog.getByRole('button', { name: 'Salvar preferências' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByRole('button', { name: 'Personalizado' })).toBeVisible();
  await expect(page.getByText('40:00', { exact: true })).toBeVisible();
});
