import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import {
  clearFocus,
  clearPlans,
  clearQuests,
  clearReviews,
  completeQuest,
  controlClock,
  createQuest,
  enter,
  resetServerClock,
  sessionsOf,
  shift,
  sql,
  today as apiToday,
} from './support/aether';

test.beforeEach(async ({ request }) => {
  await resetServerClock(request);
  await clearQuests(request);
  await clearPlans();
  await clearFocus();
  await clearReviews();
  await request.patch('/api/player', { data: { onboarded: true } });
});

test.afterEach(async ({ request }) => {
  await resetServerClock(request);
  await clearFocus();
  await clearQuests(request);
  await clearReviews();
});

const dialog = (page: Page) => page.getByRole('dialog');

/** Valor de um indicador da faixa (ex.: "Pendentes"). */
function metric(scope: Page | ReturnType<typeof dialog>, label: string) {
  return scope.getByText(label, { exact: true }).locator('..');
}

async function openReview(page: Page) {
  await page.getByRole('button', { name: 'Encerrar dia', exact: true }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Encerrar dia' })).toBeVisible();
}

async function xpToday(request: APIRequestContext): Promise<number> {
  const body = (await (await request.get('/api/player/progress')).json()) as { xpToday: number };
  return body.xpToday;
}

test('o resumo mostra Planejadas 3, Concluídas 1 e Pendentes 2', async ({ page, request }) => {
  const day = await apiToday(request);
  const done = await createQuest(request, { title: 'Quest feita', date: day, estimateMin: 30 });
  await createQuest(request, { title: 'Quest aberta A', date: day });
  await createQuest(request, { title: 'Quest aberta B', date: day });
  await completeQuest(request, done.id);

  await enter(page);
  await openReview(page);
  const box = dialog(page);
  await expect(metric(box, 'Planejadas')).toContainText('3');
  await expect(metric(box, 'Concluídas')).toContainText('1');
  await expect(metric(box, 'Pendentes')).toContainText('2');
  await expect(box.getByText('Previsto · realizado')).toBeVisible();
  await expect(box.getByText('Entregas')).toBeVisible();
  await expect(box.getByText('Foco por categoria')).toBeVisible();
});

test('pendência para Amanhã com o motivo Cansaço: aparece em Amanhã, fica no histórico e rende +10 XP', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Estudar inglês', date: day });
  await enter(page);
  const before = await xpToday(request);

  await openReview(page);
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Pendências' })).toBeVisible();
  await dialog(page).getByLabel('Destino').selectOption({ label: 'Amanhã' });
  await dialog(page).getByLabel('Motivo').selectOption({ label: 'Cansaço' });
  await dialog(page).getByLabel('Observação opcional').fill('dia puxado');
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Reflexão opcional' })).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Encerrar dia · +10 XP' }).click();

  const closed = dialog(page);
  await expect(closed.getByRole('heading', { name: 'Dia encerrado' })).toBeVisible();
  await expect(closed.getByText('Revisão registrada · +10 XP')).toBeVisible();
  await expect(closed.getByText('Quests de amanhã').locator('..')).toContainText('1');
  expect(await xpToday(request)).toBe(before + 10);

  await closed.getByRole('button', { name: 'Planejar amanhã' }).click();
  await expect(page).toHaveURL(new RegExp(`dia=${shift(day, 1)}`));
  await page.getByRole('button', { name: /^Estudar inglês/ }).click();
  await page.getByText(/Histórico · 1 adiamentos/).click();
  await expect(page.getByText(/Cansaço/)).toBeVisible();
  await expect(page.getByText(/dia puxado/)).toBeVisible();

  // O painel passa a mostrar a revisão registrada.
  await page.keyboard.press('Escape');
  await page.goto('/');
  await expect(page.getByText('Revisão registrada')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Consultar' })).toBeVisible();
});

test('"Escolher data" com data passada mostra "Escolha uma data futura." no diálogo', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Quest com data', date: day });
  await enter(page);
  await openReview(page);
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();

  const box = dialog(page);
  await box.getByLabel('Destino').selectOption({ label: 'Escolher data' });
  await expect(box.getByLabel('Nova data')).toBeVisible();
  await box.getByLabel('Nova data').fill(shift(day, -1));
  await box.getByRole('button', { name: 'Continuar' }).click();
  await expect(box.getByText('Escolha uma data futura.')).toBeVisible();
  await expect(box.getByRole('heading', { name: 'Pendências' })).toBeVisible();

  // Com uma data futura segue para a reflexão.
  await box.getByLabel('Nova data').fill(shift(day, 3));
  await box.getByRole('button', { name: 'Continuar' }).click();
  await expect(box.getByRole('heading', { name: 'Reflexão opcional' })).toBeVisible();
});

test('"Aplicar o primeiro motivo a todas" copia o motivo e Voltar preserva as escolhas', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  for (const title of ['Pendência 1', 'Pendência 2', 'Pendência 3']) {
    await createQuest(request, { title, date: day });
  }
  await enter(page);
  await openReview(page);
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();

  const box = dialog(page);
  const reasons = box.getByLabel('Motivo');
  await expect(reasons).toHaveCount(3);
  await reasons.nth(0).selectOption({ label: 'Cansaço' });
  await box.getByLabel('Destino').nth(1).selectOption({ label: 'Cancelar' });
  await box.getByRole('button', { name: 'Aplicar o primeiro motivo a todas' }).click();
  for (let i = 0; i < 3; i++)
    await expect(reasons.nth(i).locator('option:checked')).toHaveText('Cansaço');

  // Continuar → Voltar → Voltar: as escolhas continuam.
  await box.getByRole('button', { name: 'Continuar' }).click();
  await expect(box.getByRole('heading', { name: 'Reflexão opcional' })).toBeVisible();
  await box.getByRole('button', { name: 'Voltar' }).click();
  await expect(box.getByLabel('Destino').nth(1).locator('option:checked')).toHaveText('Cancelar');
  await expect(box.getByLabel('Motivo').nth(2).locator('option:checked')).toHaveText('Cansaço');
});

test('os campos de texto têm limite de 2.000 caracteres (B7)', async ({ page, request }) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Quest com nota', date: day });
  await enter(page);
  await openReview(page);
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();
  await expect(dialog(page).getByLabel('Observação opcional')).toHaveAttribute('maxlength', '2000');
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();
  for (const name of [
    'O que funcionou bem?',
    'O que dificultou o progresso?',
    'O que fazer diferente amanhã?',
  ]) {
    await expect(dialog(page).getByLabel(name)).toHaveAttribute('maxlength', '2000');
  }
  const long = await page.request.put(`/api/days/${day}/review`, {
    data: { wentWell: 'x'.repeat(2001), items: [] },
  });
  expect(long.status()).toBe(400);
});

test('sem pendências o resumo vai direto para a reflexão; encerrar duas vezes paga o bônus uma vez só', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const done = await createQuest(request, { title: 'Tudo feito', date: day });
  await completeQuest(request, done.id);
  await enter(page);
  const before = await xpToday(request);

  await openReview(page);
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Reflexão opcional' })).toBeVisible();
  // Clique duplo no botão de encerrar: um único registro.
  await dialog(page).getByRole('button', { name: 'Encerrar dia · +10 XP' }).dblclick();
  await expect(dialog(page).getByRole('heading', { name: 'Dia encerrado' })).toBeVisible();
  expect(await xpToday(request)).toBe(before + 10);

  // De novo pela API (e dois pedidos ao mesmo tempo): atualiza a revisão, sem novo bônus.
  const body = { rating: 4, wentWell: 'segunda vez', items: [] };
  const both = await Promise.all([
    request.put(`/api/days/${day}/review`, { data: body }),
    request.put(`/api/days/${day}/review`, { data: body }),
  ]);
  expect(both.map((r) => r.status())).toEqual([200, 200]);
  expect(await xpToday(request)).toBe(before + 10);
  expect(await sql('select count(*)::int as n from daily_reviews')).toEqual([{ n: 1 }]);
  const saved = (await (await request.get(`/api/days/${day}/review`)).json()) as {
    review: { rating: number; wentWell: string };
  };
  expect(saved.review).toMatchObject({ rating: 4, wentWell: 'segunda vez' });
});

test('encerrar de novo com pendências já encaminhadas não duplica o movimento nem o item', async ({
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Encaminhar uma vez', date: day });
  const body = { items: [{ questId: quest.id, action: 'tomorrow' }] };
  expect((await request.put(`/api/days/${day}/review`, { data: body })).status()).toBe(200);
  expect((await request.put(`/api/days/${day}/review`, { data: body })).status()).toBe(200);
  expect(
    await sql('select count(*)::int as n from quest_moves where "questId" = $1', [quest.id]),
  ).toEqual([{ n: 1 }]);
  expect(
    await sql('select count(*)::int as n from review_items where "questId" = $1', [quest.id]),
  ).toEqual([{ n: 1 }]);
});

test('encerrar com foco rodando pergunta antes se salva o tempo', async ({ page, request }) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Quest em foco', date: day });
  const clock = await controlClock(page);
  await enter(page);
  await page.getByRole('button', { name: 'Iniciar foco' }).click();
  await expect(page.getByText(/^Em concentração · /)).toBeVisible();
  await clock.advance(120_000);

  await page.getByRole('button', { name: 'Encerrar dia', exact: true }).click();
  const box = dialog(page);
  await expect(box.getByRole('heading', { name: 'Sessão em curso' })).toBeVisible();
  await expect(box.getByText('Salvar o tempo antes de revisar o dia?')).toBeVisible();

  // Voltar mantém a sessão em andamento.
  await box.getByRole('button', { name: 'Voltar' }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

  await page.getByRole('button', { name: 'Encerrar dia', exact: true }).click();
  await dialog(page).getByRole('button', { name: 'Encerrar e revisar' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Encerrar dia' })).toBeVisible();
  await expect(metric(dialog(page), 'Pendentes')).toContainText('1');
  const sessions = await sessionsOf(request, `questId=${quest.id}`);
  expect(sessions).toHaveLength(1);
  expect(sessions[0].effectiveSec).toBeGreaterThanOrEqual(120);
  await expect(page.getByRole('button', { name: 'Pausar' })).toHaveCount(0);
});

test('Resumo do dia depois de encerrar mostra o resumo, os destinos e a reflexão registrada', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const done = await createQuest(request, { title: 'Feita hoje', date: day });
  await createQuest(request, { title: 'Ficou para depois', date: day });
  await completeQuest(request, done.id);
  await enter(page);

  await openReview(page);
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();
  await dialog(page).getByLabel('Destino').selectOption({ label: 'Amanhã' });
  await dialog(page).getByLabel('Motivo').selectOption({ label: 'Cansaço' });
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();
  await dialog(page).getByLabel('Como foi seu desempenho?').selectOption('4');
  await dialog(page).getByLabel('O que funcionou bem?').fill('Foquei cedo');
  await dialog(page).getByLabel('O que dificultou o progresso?').fill('Reuniões');
  await dialog(page).getByLabel('O que fazer diferente amanhã?').fill('Dormir melhor');
  await dialog(page).getByRole('button', { name: 'Encerrar dia · +10 XP' }).click();
  await dialog(page).getByRole('button', { name: 'Depois' }).click();
  await expect(dialog(page)).toBeHidden();

  await page.getByRole('button', { name: 'Resumo do dia' }).click();
  const box = dialog(page);
  await expect(metric(box, 'Concluídas')).toContainText('1/2');
  await expect(metric(box, 'Adiadas')).toContainText('1');
  await expect(box.getByRole('button', { name: /Ficou para depois/ })).toContainText('Adiada');
  await expect(box.getByRole('button', { name: /Feita hoje/ })).toContainText('Concluída');
  await box.getByText('Impedimentos').click();
  await expect(box.getByText(/Amanhã · Cansaço/)).toBeVisible();
  await box.getByText('Reflexão').click();
  await expect(box.getByText('4/5')).toBeVisible();
  await expect(box.getByText('Funcionou · Foquei cedo')).toBeVisible();
  await expect(box.getByText('Dificuldade · Reuniões')).toBeVisible();
  await expect(box.getByText('Amanhã · Dormir melhor')).toBeVisible();
});

test('cancelar e manter: a quest cancelada sai das pendências e a mantida continua hoje', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Vai cancelar', date: day });
  await createQuest(request, { title: 'Vai ficar', date: day });
  await enter(page);
  await openReview(page);
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();
  await dialog(page).getByLabel('Destino').nth(0).selectOption({ label: 'Cancelar' });
  await dialog(page).getByRole('button', { name: 'Continuar' }).click();
  await dialog(page).getByRole('button', { name: 'Encerrar dia · +10 XP' }).click();
  await dialog(page).getByRole('button', { name: 'Depois' }).click();

  await expect(page.getByRole('button', { name: 'Concluir Vai ficar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Concluir Vai cancelar' })).toHaveCount(0);
});
