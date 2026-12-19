import { expect, test } from '@playwright/test';
import {
  clearPlans,
  clearQuests,
  completeQuest,
  createQuest,
  enter,
  resetProgress,
  short,
  shift,
  today as apiToday,
} from './support/aether';

test.beforeEach(async ({ request }) => {
  await clearQuests(request);
  await clearPlans();
});

test.afterEach(async ({ request }) => {
  await clearQuests(request);
});

/** Faixa de resumo: o valor que acompanha o rótulo (ex.: "XP do dia"). */
function metric(page: import('@playwright/test').Page, label: string) {
  return page.getByText(label, { exact: true }).locator('..');
}

test('primeiro acesso: boas-vindas sem missões, depois o nome escolhido aparece na identidade', async ({
  page,
  request,
}) => {
  await request.patch('/api/player', { data: { onboarded: false, name: 'Jogador' } });
  await page.goto('/');
  const welcome = page.getByRole('dialog', { name: /Aviso/ });
  await expect(welcome.getByText('Nenhuma missão pendente hoje.')).toBeVisible();

  await welcome.getByRole('button', { name: 'Acessar painel' }).click();
  const first = page.getByRole('dialog', { name: 'Primeiro acesso' });
  await expect(first).toBeVisible();
  await first.getByLabel('Como quer ser chamado?').fill('Aurora');
  await first.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Aurora' })).toBeVisible();

  // Ao recarregar, o primeiro acesso não volta.
  await page.reload();
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Aurora' })).toBeVisible();
});

test('concluir a única prioridade rende +60 XP (+50 das conquistas) e desfazer devolve tudo', async ({
  page,
}) => {
  // Etapa 7: a primeira conclusão libera O Despertar e Precisão Absoluta (+25 cada), revogadas ao desfazer.
  await resetProgress();
  await enter(page);
  await page.getByRole('button', { name: 'Nova quest' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nova quest' });
  await dialog.getByLabel('Título').fill('Escrever o relatório');
  await dialog.getByLabel('Prioridade').check();
  await dialog.getByRole('button', { name: 'Salvar quest' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Concluir Escrever o relatório' }).click();
  await expect(metric(page, 'Prioridades')).toContainText('1 / 1');
  await expect(metric(page, 'XP do dia')).toContainText('+110');
  await expect(page.getByText('110 / 400 XP')).toBeVisible();

  await page.getByRole('button', { name: 'Desfazer Escrever o relatório' }).click();
  await expect(metric(page, 'XP do dia')).toContainText('+0');
  await expect(metric(page, 'Prioridades')).toContainText('0 / 1');
  await expect(page.getByRole('button', { name: 'Concluir Escrever o relatório' })).toBeVisible();
  await expect(page.getByText('0 / 400 XP')).toBeVisible();
});

test('uma quest só com título entra em Outras quests e o editor prevê 20 XP', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Nova quest' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nova quest' });
  await dialog.getByLabel('Título').fill('Organizar a mesa');
  await dialog.getByRole('button', { name: 'Salvar quest' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByText('Outras quests')).toBeVisible();
  await page.getByRole('button', { name: /^Organizar a mesa/ }).click();
  await page.getByRole('button', { name: 'Editar' }).click();
  const editor = page.getByRole('dialog', { name: 'Editar quest' });
  await expect(editor.getByText(/20 XP/)).toBeVisible();
});

test('salvar sem título mostra o erro dentro do diálogo e não cria nada', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Nova quest' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nova quest' });
  await dialog.getByRole('button', { name: 'Salvar quest' }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Informe um título.');
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByText('Nenhuma quest planejada.')).toBeVisible();
});

test('a 4ª prioridade do dia é recusada com aviso e a quest continua sem prioridade', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  for (const title of ['Prioridade A', 'Prioridade B', 'Prioridade C']) {
    await createQuest(request, { title, date: day, priority: true });
  }
  await createQuest(request, { title: 'Quarta quest', date: day });
  await enter(page);

  await page.getByRole('button', { name: 'Priorizar Quarta quest' }).click();
  await expect(page.getByRole('status')).toHaveText('No máximo 3 prioridades por dia');
  await expect(page.getByRole('button', { name: 'Priorizar Quarta quest' })).toBeVisible();
});

test('concluir uma quest sem data traz para hoje sem virar adiamento e desfazer devolve para Sem data', async ({
  page,
  request,
}) => {
  await createQuest(request, { title: 'Pendência antiga', date: null });
  await enter(page, '/?dia=sem-data');
  await page.getByRole('button', { name: 'Concluir Pendência antiga' }).click();
  await expect(page.getByText('Nenhuma pendência sem data.')).toBeVisible();

  await enter(page);
  await expect(page.getByRole('button', { name: 'Desfazer Pendência antiga' })).toBeVisible();
  await page.getByRole('button', { name: /^Pendência antiga/ }).click();
  await page.getByText(/Histórico · 0 adiamentos/).click();
  await expect(page.getByText('Concluída', { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/→/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Desfazer conclusão' }).click();

  await enter(page, '/?dia=sem-data');
  await expect(page.getByRole('button', { name: 'Concluir Pendência antiga' })).toBeVisible();
});

test('numa quest concluída, Prioridade e Entrega ficam desabilitadas no editor', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Já feita', date: day });
  await completeQuest(request, quest.id);
  await enter(page);

  await page.getByRole('button', { name: /^Já feita/ }).click();
  await page.getByRole('button', { name: 'Editar' }).click();
  const editor = page.getByRole('dialog', { name: 'Editar quest' });
  await expect(editor.getByLabel('Prioridade')).toBeDisabled();
  await expect(editor.getByLabel('Entrega')).toBeDisabled();
});

test('reagendar para amanhã com motivo tira de hoje e o histórico mostra origem, destino e motivo', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Ligar para o banco', date: day });
  await enter(page);

  await page.getByRole('button', { name: /^Ligar para o banco/ }).click();
  await page.getByRole('button', { name: 'Reagendar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Reagendar' });
  await dialog.getByLabel('Impedimento').selectOption({ label: 'Imprevisto' });
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Nenhuma quest planejada.')).toBeVisible();

  await page.getByRole('button', { name: 'Amanhã' }).click();
  await expect(page.getByRole('button', { name: /^Ligar para o banco/ })).toBeVisible();
  await page.getByRole('button', { name: /^Ligar para o banco/ }).click();
  await page.getByText(/Histórico · 1 adiamentos/).click();
  await expect(
    page.getByText(`${short(day)} → ${short(shift(day, 1))} · Imprevisto`),
  ).toBeVisible();
});

test('excluir uma quest com histórico pede confirmação e ela some das listas', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const quest = await createQuest(request, { title: 'Com histórico', date: day });
  await request.post(`/api/quests/${quest.id}/move`, { data: { date: shift(day, 1) } });
  await enter(page, `/?dia=${shift(day, 1)}`);

  await page.getByRole('button', { name: /^Com histórico/ }).click();
  await page.getByText('Organizar e gerenciar').click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  const confirm = page.getByRole('dialog', { name: 'Excluir quest?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Confirmar exclusão' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('Nenhuma quest planejada.')).toBeVisible();

  // Exclusão lógica: some das respostas da API, mas a linha continua no banco.
  expect((await request.get(`/api/quests/${quest.id}`)).status()).toBe(404);
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const result = await client.query('select "removedAt" from quests where id = $1', [quest.id]);
    expect(result.rows[0]?.removedAt).not.toBeNull();
  } finally {
    await client.end();
  }
});

test('com a API fora do ar, o erro aparece em português dentro do diálogo e o texto digitado fica', async ({
  page,
}) => {
  await enter(page);
  await page.route(
    (url) => url.pathname === '/api/quests',
    (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()),
  );
  await page.getByRole('button', { name: 'Nova quest' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nova quest' });
  await dialog.getByLabel('Título').fill('Sem conexão');
  await dialog.getByRole('button', { name: 'Salvar quest' }).click();

  await expect(dialog.getByRole('alert')).toHaveText(
    'Não foi possível falar com o servidor local. Verifique se o Aether está rodando.',
  );
  await expect(dialog.getByLabel('Título')).toHaveValue('Sem conexão');
});

test('o título não aceita mais de 200 caracteres e a API recusa com VALIDATION_ERROR', async ({
  page,
  request,
}) => {
  await enter(page);
  await page.getByRole('button', { name: 'Nova quest' }).click();
  const title = page.getByRole('dialog', { name: 'Nova quest' }).getByLabel('Título');
  await title.pressSequentially('a'.repeat(205));
  await expect(title).toHaveValue('a'.repeat(200));

  const response = await request.post('/api/quests', { data: { title: 'a'.repeat(201) } });
  expect(response.status()).toBe(400);
  expect(await response.json()).toMatchObject({ code: 'VALIDATION_ERROR' });
});

test('trocar de tela e voltar não repete as boas-vindas', async ({ page }) => {
  await enter(page);
  await page.getByRole('button', { name: 'Perfil' }).click();
  await expect(page.getByRole('heading', { name: 'Perfil' })).toBeVisible();
  await page.getByRole('button', { name: 'Hoje' }).first().click();
  await expect(page.getByRole('button', { name: 'Nova quest' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('plano fixado sem prioridades: a faixa usa as prioridades atuais e o rodapé não fala em plano original', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const plain = await createQuest(request, { title: 'Quest comum', date: day });
  await completeQuest(request, plain.id);
  await createQuest(request, { title: 'Prioridade nova A', date: day, priority: true });
  await createQuest(request, { title: 'Prioridade nova B', date: day, priority: true });
  await enter(page);

  await expect(metric(page, 'Prioridades')).toContainText('0 / 2');
  await expect(page.getByText(/Plano original/)).toHaveCount(0);
});
