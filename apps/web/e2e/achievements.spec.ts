import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import {
  completeQuest,
  controlClock,
  createQuest,
  enter,
  resetDb,
  today as apiToday,
  resetServerClock,
  settleProgress,
  sql,
} from './support/aether';

test.beforeEach(async ({ request }) => {
  await resetServerClock(request);
  await resetDb();
});

test.afterEach(async ({ request }) => {
  await resetServerClock(request);
});

function eventDialog(page: Page, title: string) {
  return page.getByRole('dialog', { name: title });
}

/** Linha de identidade de Hoje (`#status`): Rank, nível, título e XP. */
function identity(page: Page) {
  return page.locator('#status');
}

/** Quests de 3 h com entrega: 100 + 30 = 130 XP cada. */
async function deliveries(request: APIRequestContext, day: string, n: number, prefix: string) {
  const list = [];
  for (let i = 1; i <= n; i += 1) {
    list.push(
      await createQuest(request, {
        title: `${prefix} ${i}`,
        date: day,
        estimateMin: 180,
        delivery: true,
      }),
    );
  }
  return list;
}

test('primeira quest prioritária: O Despertar e Precisão Absoluta em sequência, 110 XP; desfazer revoga e desequipa; concluir de novo paga de novo', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Revisar anotações', date: day, priority: true });
  await enter(page, '/', { progressDialogs: 'keep' });
  await expect(identity(page)).toContainText('0 / 400 XP');

  await page.getByRole('button', { name: 'Concluir Revisar anotações' }).click();
  const first = eventDialog(page, 'Conquista desbloqueada');
  await expect(first.getByRole('heading', { name: 'O Despertar' })).toBeVisible();
  await expect(first.getByText('+25 XP de conquista')).toBeVisible();
  await expect(first.getByText('Dispensar sequência')).toBeVisible();
  await page.screenshot({ path: 'test-results/achievements-unlocked.png' });
  // Equipar o título fecha o diálogo; a sequência continua com a próxima conquista.
  await first.getByRole('button', { name: 'Equipar' }).click();
  await expect(
    eventDialog(page, 'Conquista desbloqueada').getByRole('heading', { name: 'Precisão Absoluta' }),
  ).toBeVisible();
  await eventDialog(page, 'Conquista desbloqueada')
    .getByRole('button', { name: 'Continuar' })
    .click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await expect(identity(page)).toContainText('110 / 400 XP');
  await expect(identity(page).getByText('O Desperto', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Desfazer Revisar anotações' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Conclusão desfeita · XP revertido · −1 INT · Conquistas revogadas: O Despertar, Precisão Absoluta',
  );
  await expect(identity(page)).toContainText('0 / 400 XP');
  await expect(identity(page).getByText('O Desperto', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: 'Concluir Revisar anotações' }).click();
  await expect(
    eventDialog(page, 'Conquista desbloqueada').getByRole('heading', { name: 'O Despertar' }),
  ).toBeVisible();
  await eventDialog(page, 'Conquista desbloqueada')
    .getByRole('button', { name: 'Continuar' })
    .click();
  await expect(
    eventDialog(page, 'Conquista desbloqueada').getByRole('heading', { name: 'Precisão Absoluta' }),
  ).toBeVisible();
  await eventDialog(page, 'Conquista desbloqueada')
    .getByRole('button', { name: 'Continuar' })
    .click();
  await expect(identity(page)).toContainText('110 / 400 XP');

  const kinds = await sql(
    `select kind::text, payload->>'index' as index from progress_events where kind in ('achievement', 'revoked') order by id`,
  );
  expect(kinds.map((e) => `${e.kind}:${e.index}`)).toEqual([
    'achievement:0',
    'achievement:25',
    'revoked:0',
    'revoked:25',
    'achievement:0',
    'achievement:25',
  ]);
});

test('"Dispensar sequência" fecha o diálogo e as conquistas seguintes não voltam', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Ler um capítulo', date: day, priority: true });
  await enter(page, '/', { progressDialogs: 'keep' });
  await page.getByRole('button', { name: 'Concluir Ler um capítulo' }).click();
  await eventDialog(page, 'Conquista desbloqueada').getByText('Dispensar sequência').click();
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.reload();
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  await expect(identity(page)).toContainText('110 / 400 XP');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('30 min de foco liberam Primeiro Cultivo, que continua obtida depois de remover a sessão', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Respirar fundo', date: day });
  const saved = await request.post('/api/focus/sessions', {
    data: { questId: quest.id, day, minutes: 30, start: '07:00' },
  });
  expect(saved.ok()).toBe(true);
  const session = (await saved.json()) as { id: number };

  // A abertura do app reconcilia e mostra a conquista depois das boas-vindas.
  await enter(page, '/', { progressDialogs: 'keep' });
  const dialog = eventDialog(page, 'Conquista desbloqueada');
  await expect(dialog.getByRole('heading', { name: 'Primeiro Cultivo' })).toBeVisible();
  await expect(dialog.getByText('30min / 30min')).toBeVisible();
  await dialog.getByRole('button', { name: 'Continuar' }).click();

  expect((await request.delete(`/api/focus/sessions/${session.id}`)).ok()).toBe(true);
  const progress = (await (await request.get('/api/player/progress')).json()) as {
    totalXp: number;
    achievements: Array<{ name: string }>;
  };
  expect(progress.achievements.map((a) => a.name)).toEqual(['Primeiro Cultivo']);
  expect(progress.totalXp).toBe(25);
  expect(await sql(`select 1 from progress_events where kind = 'revoked'`)).toHaveLength(0);
});

test('o XP cruza 400: nível 2 com realce; desfazer volta ao nível 1 sem diálogo', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const [a, b] = await deliveries(request, day, 3, 'Entrega');
  await completeQuest(request, a.id);
  await completeQuest(request, b.id);
  // 2 × 130 + O Despertar (25) + A Primeira Obra (50) = 335 XP
  await settleProgress(request);
  await enter(page, '/', { progressDialogs: 'keep' });
  await expect(identity(page)).toContainText('RANK E · NÍVEL 1');
  await expect(identity(page)).toContainText('335 / 400 XP');

  await page.getByRole('button', { name: 'Concluir Entrega 3' }).click();
  await expect(identity(page)).toContainText('RANK E · NÍVEL 2');
  await expect(identity(page)).toHaveClass(/flash/);
  await expect(identity(page)).toContainText('65 / 400 XP');
  await expect(page.getByRole('status')).toContainText('Entrega 3 · +130 XP');

  await page.getByRole('button', { name: 'Desfazer Entrega 3' }).click();
  // O aviso da própria ação cita a queda de nível (e não um segundo aviso depois).
  await expect(page.getByRole('status')).toContainText('Conclusão desfeita · XP revertido');
  await expect(page.getByRole('status')).toContainText('Voltou ao nível 1');
  await expect(identity(page)).toContainText('RANK E · NÍVEL 1');
  await expect(identity(page)).not.toHaveClass(/flash/);
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await sql(`select 1 from progress_events where kind = 'level_down'`)).toHaveLength(1);
});

test('Rank D pela primeira vez: promoção E → D depois da conquista; cair e voltar a D não repete a promoção', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const day = await apiToday(request);
  const quests = await deliveries(request, day, 25, 'Obra');
  for (const quest of quests.slice(0, 24)) await completeQuest(request, quest.id);
  // 24 × 130 + 25 + 50 + 50 + 100 + 100 = 3445 XP (nível 9, Rank E)
  await settleProgress(request);
  await enter(page, '/', { progressDialogs: 'keep' });
  await expect(identity(page)).toContainText('RANK E · NÍVEL 9');

  // 25ª entrega: Arquiteto de Sonhos (+250) e 3825 XP → nível 10, Rank D.
  await page.getByRole('button', { name: 'Concluir Obra 25' }).click();
  const badge = eventDialog(page, 'Conquista desbloqueada');
  await expect(badge.getByRole('heading', { name: 'Arquiteto de Sonhos' })).toBeVisible();
  await badge.getByRole('button', { name: 'Continuar' }).click();
  const promotion = eventDialog(page, 'Promoção de Rank');
  await expect(promotion.getByRole('heading', { name: 'Rank D · Aprendiz' })).toBeVisible();
  await expect(promotion.getByText('Nível 10 alcançado')).toBeVisible();
  await expect(promotion.getByLabel('Rank E')).toBeVisible();
  await expect(promotion.getByLabel('Rank D')).toBeVisible();
  await page.screenshot({ path: 'test-results/achievements-promotion.png' });
  await promotion.getByRole('button', { name: 'Rever' }).click();
  await expect(promotion.getByRole('heading', { name: 'Rank D · Aprendiz' })).toBeVisible();
  await promotion.getByRole('button', { name: 'Continuar' }).click();
  await expect(identity(page)).toContainText('RANK D · NÍVEL 10');

  await page.getByRole('button', { name: 'Desfazer Obra 25' }).click();
  await expect(identity(page)).toContainText('RANK E · NÍVEL 9');
  await page.getByRole('button', { name: 'Concluir Obra 25' }).click();
  await expect(badge.getByRole('heading', { name: 'Arquiteto de Sonhos' })).toBeVisible();
  await badge.getByRole('button', { name: 'Continuar' }).click();
  await expect(identity(page)).toContainText('RANK D · NÍVEL 10');
  await expect(page.getByRole('dialog')).toBeHidden();
  const promotions = await sql(
    `select payload->>'promotion' as promotion from progress_events where kind = 'rank_up' order by id`,
  );
  expect(promotions.map((p) => p.promotion)).toEqual(['true', 'false']);
});

test('com o foco rodando, a conquista liberada por tempo manual só aparece quando o foco é pausado', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Escrever relatório', date: day });
  await createQuest(request, { title: 'Treinar vocabulário', date: day });
  // Relógio da página e da API às 15:00 do dia: o tempo manual às 07:00 não coincide com o foco.
  await controlClock(page, Date.parse(`${day}T18:00:00Z`));
  await enter(page, '/', { progressDialogs: 'keep' });

  await page.getByRole('button', { name: 'Focar em Escrever relatório' }).click();
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

  await page.getByRole('button', { name: 'Tempo manual' }).click();
  const manual = page.getByRole('dialog', { name: 'Registrar tempo' });
  await manual
    .getByLabel('Quest')
    .selectOption({ label: `Treinar vocabulário · ${day.slice(8)}/${day.slice(5, 7)}` });
  await manual.getByLabel('Duração em minutos').fill('30');
  await manual.getByText('Horário e observação').click();
  await manual.getByLabel('Início opcional').fill('07:00');
  await manual.getByRole('button', { name: 'Registrar tempo' }).click();
  await expect(manual).toBeHidden();

  // A conquista já existe na API, mas o diálogo espera o foco.
  await expect
    .poll(async () => (await sql(`select index from achievements`)).map((r) => r.index))
    .toEqual([6]);
  await expect(page.getByRole('dialog')).toBeHidden();

  await page.getByRole('button', { name: 'Pausar' }).click();
  await expect(
    eventDialog(page, 'Conquista desbloqueada').getByRole('heading', { name: 'Primeiro Cultivo' }),
  ).toBeVisible();
});

test('o título equipado aparece na identidade de Hoje; pela API, título de conquista não obtida é recusado', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Organizar mesa', date: day });
  await completeQuest(request, quest.id);
  await settleProgress(request);

  const refused = await request.put('/api/player/title', { data: { index: 3 } });
  expect(refused.status()).toBe(422);
  expect(await refused.json()).toMatchObject({ code: 'TITLE_NOT_UNLOCKED' });
  // Segredo não obtido: a mesma resposta, sem revelar nada.
  const secret = await request.put('/api/player/title', { data: { index: 30 } });
  expect(await secret.json()).toMatchObject({ code: 'TITLE_NOT_UNLOCKED' });

  expect((await request.put('/api/player/title', { data: { index: 0 } })).ok()).toBe(true);
  await enter(page, '/', { progressDialogs: 'keep' });
  await expect(identity(page).getByText('O Desperto', { exact: true })).toBeVisible();
});

test('o segredo Rompedor de Correntes não obtido não aparece na tela nem nas respostas da API', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, {
    title: 'Arrumar arquivos',
    date: day,
    delivery: true,
  });
  await completeQuest(request, quest.id);
  // As conquistas desta quest já foram tratadas: nenhum diálogo da fila disputa a página com o teste.
  await settleProgress(request);

  const responses = await Promise.all([
    request.get('/api/player/progress'),
    request.post('/api/progress/sync'),
    request.get('/api/progress/events'),
    request.get('/api/player'),
    request.get('/api/catalog'),
  ]);
  for (const response of responses) {
    expect(response.ok()).toBe(true);
    const text = await response.text();
    expect(text).not.toContain('Rompedor de Correntes');
    expect(text).not.toContain('adiá-la em 3 datas');
  }

  await enter(page, '/');
  await expect(page.getByText('PRÓXIMA CONQUISTA')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Rompedor de Correntes');
});

test('o cartão Próxima conquista mostra a pública mais próxima e o que falta; clicar abre o Perfil', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Primeira missão', date: day });
  await completeQuest(request, quest.id);
  await settleProgress(request);
  await enter(page, '/', { progressDialogs: 'keep' });

  const card = page.getByRole('button', { name: /PRÓXIMA CONQUISTA/ });
  await expect(card).toContainText('Aprendiz da Guilda');
  await expect(card).toContainText('Faltam 9 quests');
  await page.screenshot({ path: 'test-results/achievements-up-next.png' });
  await card.click();
  await expect(page).toHaveURL(/\/perfil$/);
});

test('sync em paralelo: cada conquista é desbloqueada e registrada uma vez só', async ({
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Paralela', date: day, priority: true });
  await completeQuest(request, quest.id);

  const calls = await Promise.all([
    ...Array.from({ length: 6 }, () => request.post('/api/progress/sync')),
    request.get('/api/player/progress'),
    request.get('/api/player/progress'),
  ]);
  for (const call of calls) expect(call.ok()).toBe(true);

  expect((await sql('select index from achievements order by index')).map((r) => r.index)).toEqual([
    0, 25,
  ]);
  const events = await sql(`select kind::text from progress_events order by id`);
  expect(events.map((e) => e.kind)).toEqual(['achievement', 'achievement']);

  // Desfazer com chamadas em paralelo: revoga uma vez só.
  expect((await request.post(`/api/quests/${quest.id}/undo`)).ok()).toBe(true);
  await Promise.all(Array.from({ length: 6 }, () => request.post('/api/progress/sync')));
  const revoked = await sql(`select 1 from progress_events where kind = 'revoked'`);
  expect(revoked).toHaveLength(2);
  expect(await sql('select index from achievements')).toHaveLength(0);
});
