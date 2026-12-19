import { ACHIEVEMENTS } from '@aether/domain';
import { expect, test, type Page } from '@playwright/test';
import {
  completeQuest,
  enter,
  resetDb,
  settleProgress,
  sql,
  today as apiToday,
} from './support/aether';

test.beforeEach(async () => {
  await resetDb();
});

/** Identidade do Perfil (`#status`): Rank, nome, título, nível e XP. */
const identity = (page: Page) => page.locator('#status');
const menu = (page: Page) => page.getByRole('group', { name: 'Seções do perfil' });
/** Recarrega a página já numa tela (o aviso de boas-vindas volta a cada carga). */
const reopen = (page: Page, path: string) => enter(page, path, { progressDialogs: 'keep' });
const goTo = (page: Page, tab: string) => menu(page).getByRole('button', { name: tab }).click();

/** Conclui uma quest simples (sem prioridade: só O Despertar) e acalma os eventos pendentes. */
async function firstQuest(
  page: Page,
  title = 'Primeira missão',
  extra: Record<string, unknown> = {},
) {
  const day = await apiToday(page.request);
  const response = await page.request.post('/api/quests', { data: { title, date: day, ...extra } });
  expect(response.ok()).toBe(true);
  const quest = (await response.json()) as { id: number };
  await completeQuest(page.request, quest.id);
  await settleProgress(page.request);
  return quest;
}

test('jogador novo: nível 1, Rank E, 0 XP, 0/36 conquistas e as mensagens de vazio', async ({
  page,
}) => {
  await enter(page, '/perfil');
  await expect(page.getByRole('heading', { name: 'Resumo' })).toBeVisible();
  await expect(identity(page)).toContainText('Rank E · Desperto');
  await expect(identity(page)).toContainText('Nível 1');
  await expect(identity(page)).toContainText('0 / 400 XP');
  await expect(identity(page)).toContainText('Faltam 400 XP para o nível 2');
  await expect(identity(page)).toContainText('Próximo Rank');
  await expect(identity(page)).toContainText('D · Nível 10');
  await expect(identity(page).getByRole('button', { name: 'Escolher título' })).toBeVisible();

  const summary = page.locator('.profileStats');
  await expect(summary).toContainText('Conquistas');
  await expect(summary).toContainText('0 / 36');
  await expect(page.getByText('Conclua sua primeira quest para despertar.')).toBeVisible();
  const next = page
    .getByRole('heading', { name: 'Próximas conquistas' })
    .locator('xpath=ancestor::section');
  await expect(next).toContainText('O Despertar');
  await expect(next).toContainText('Bloqueada · Falta 1 quest');
  await expect(next).toContainText('Aprendiz da Guilda');
  await expect(next).toContainText('Caçador de Missões');
  await page.screenshot({ path: 'test-results/profile-new-player.png' });
});

test('a primeira quest concluída: O Despertar em Últimas obtidas e Caminho do Caçador 1/6', async ({
  page,
}) => {
  await firstQuest(page);
  await enter(page, '/perfil');

  const last = page
    .getByRole('heading', { name: 'Últimas obtidas' })
    .locator('xpath=ancestor::section');
  await expect(last).toContainText('O Despertar');
  await expect(last).toContainText('Obtida em');
  await expect(page.locator('.profileStats')).toContainText('1 / 36');
  await expect(page.locator('.profileStats')).toContainText('Quests');

  await goTo(page, 'Conquistas');
  await expect(page).toHaveURL(/aba=conquistas/);
  await expect(page.getByText('Caminho do Caçador · 1/6')).toBeVisible();
  await expect(page.getByText('Conquistas secretas · 0/5')).toBeVisible();
  await expect(page.getByText('Feitos lendários · 0/2')).toBeVisible();

  // Clicar abre o detalhe da etapa 7, sem "desbloqueada" (não é a fila).
  await page.getByRole('button', { name: /O Despertar/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Conquista' });
  await expect(dialog.getByRole('heading', { name: 'O Despertar' })).toBeVisible();
  await expect(dialog.getByText('+25 XP de conquista')).toBeVisible();
});

test('os segredos não obtidos aparecem só como espaço reservado, sem nome, e nem a API os entrega', async ({
  page,
}) => {
  await firstQuest(page);
  await enter(page, '/perfil?aba=conquistas');
  await page.getByText('Conquistas secretas · 0/5').click();

  const placeholders = page.getByRole('button', { name: /Conquista secreta/ });
  await expect(placeholders).toHaveCount(5);
  for (const placeholder of await placeholders.all()) await expect(placeholder).toBeDisabled();
  await expect(page.getByText('Não revelada')).toHaveCount(5);
  for (const secret of ACHIEVEMENTS.slice(29, 34)) {
    await expect(page.locator('body')).not.toContainText(secret.name);
  }

  const raw = await (await page.request.get('/api/profile/achievements')).text();
  for (const secret of ACHIEVEMENTS.slice(29, 34)) {
    expect(raw).not.toContain(secret.name);
    expect(raw).not.toContain(secret.requirement);
  }
  // Na aba Títulos o título do segredo também fica oculto.
  await goTo(page, 'Títulos');
  await expect(page.getByText('Título secreto').first()).toBeVisible();
});

test('equipar "O Desperto" mostra Equipado e a identidade (Perfil e Hoje); desfazer a quest revoga, desequipa e o histórico mostra "revogada"', async ({
  page,
}) => {
  const quest = await firstQuest(page);
  await enter(page, '/perfil?aba=titulos');
  await expect(page.getByText('1 / 15')).toBeVisible();
  const row = page.locator('.badgeRow', { hasText: 'O Desperto' });
  await expect(row).toContainText('Disponível');
  await expect(page.getByRole('button', { name: 'Remover título' })).toHaveCount(0);

  await row.click();
  await page
    .getByRole('dialog', { name: 'Conquista' })
    .getByRole('button', { name: 'Equipar' })
    .click();
  await expect(page.getByRole('status')).toContainText('Título equipado · O Desperto');
  await expect(row).toContainText('Equipado');
  await expect(identity(page).getByRole('button', { name: 'O Desperto' })).toBeVisible();

  await reopen(page, '/');
  await expect(page.locator('#status').getByText('O Desperto', { exact: true })).toBeVisible();

  await reopen(page, '/perfil?aba=titulos');
  await page.getByRole('button', { name: 'Remover título' }).click();
  await expect(page.getByRole('status')).toContainText('Título removido');
  await expect(row).toContainText('Disponível');
  await expect(identity(page).getByRole('button', { name: 'Escolher título' })).toBeVisible();
  await row.click();
  await page
    .getByRole('dialog', { name: 'Conquista' })
    .getByRole('button', { name: 'Equipar' })
    .click();
  await expect(row).toContainText('Equipado');

  // Desfazer a quest revoga a conquista: o título volta a Bloqueado e sai da identidade.
  expect((await page.request.post(`/api/quests/${quest.id}/undo`)).ok()).toBe(true);
  await reopen(page, '/perfil?aba=titulos');
  await expect(row).toContainText('Bloqueado');
  await expect(page.getByRole('button', { name: 'Remover título' })).toHaveCount(0);
  await expect(identity(page).getByRole('button', { name: 'Escolher título' })).toBeVisible();

  await goTo(page, 'Histórico');
  await expect(page.getByRole('button', { name: /Conquista revogada: O Despertar/ })).toBeVisible();
  await expect(
    page.getByRole('button', { name: /O Despertar · Título liberado: O Desperto/ }),
  ).toBeVisible();
});

test('clicar em STR na lateral abre a aba Atributos com as quests que deram pontos de STR', async ({
  page,
}) => {
  await firstQuest(page, 'Corrida matinal', { attribute: 'STR' });
  await firstQuest(page, 'Ler um capítulo', { attribute: 'INT' });
  await enter(page, '/perfil');
  const str = page.getByRole('button', { name: /STR Força 1/ });
  await expect(str).toBeVisible();
  await str.click();

  await expect(page).toHaveURL(/aba=atributos/);
  const dialog = page.getByRole('dialog', { name: 'STR · Força' });
  await expect(dialog.getByText('Pontos acumulados')).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Corrida matinal/ })).toBeVisible();
  await expect(dialog.getByText('Ler um capítulo')).toHaveCount(0);

  // A quest abre os detalhes.
  await dialog.getByRole('button', { name: /Corrida matinal/ }).click();
  await expect(page.getByRole('dialog', { name: 'Detalhes da quest' })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar' }).click();

  const panel = page.locator('.attrPanel.attr-STR');
  await expect(panel).toContainText('STR · Força');
  await expect(panel).toContainText('+1 STR');
  await expect(page.getByRole('heading', { name: 'Últimos ganhos' })).toBeVisible();
  await page.screenshot({ path: 'test-results/profile-attributes.png' });
});

test('"Ver todos os Ranks" mostra os 8 Ranks com os níveis 1, 10, 20, 30, 40, 50, 75 e 100', async ({
  page,
}) => {
  await enter(page, '/perfil');
  await page.getByRole('button', { name: /Ver todos os Ranks/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Emblemas de Rank' });
  await expect(dialog.locator('.rankmap > div')).toHaveCount(8);
  const ranks = ['E · Desperto', 'D · Aprendiz', 'C · Veterano', 'B · Elite', 'A · Mestre'];
  for (const rank of [...ranks, 'S · Ascendente', 'SS · Monarca', 'SSS · Transcendente']) {
    await expect(dialog.getByRole('heading', { name: rank })).toBeVisible();
  }
  const levels = await dialog.locator('.rankmap small').allTextContents();
  expect(levels).toEqual([1, 10, 20, 30, 40, 50, 75, 100].map((n) => `Nível ${n}`));
  await expect(dialog).toContainText('Cada nível requer 400 XP.');
  await page.screenshot({ path: 'test-results/profile-ranks.png' });
});

test('cosméticos: só o liberado pode ser escolhido', async ({ page }) => {
  await firstQuest(page);
  await enter(page, '/perfil?aba=titulos');
  await page.getByText('Molduras e efeito do nome').click();
  const options = await page.getByLabel('Moldura').locator('option').allTextContents();
  expect(options).toEqual(['Padrão']);
  await expect(page.getByLabel(/Brilho do nome/)).toBeDisabled();
  const response = await page.request.put('/api/player/cosmetics', {
    data: { frame: 34, nameEffect: false },
  });
  expect(response.status()).toBe(422);
});

test('histórico: níveis, promoções e conquistas, do mais recente ao mais antigo; rever a promoção não dá bônus', async ({
  page,
}) => {
  await reopen(page, '/perfil?aba=historico');
  await expect(
    page.getByText('Primeiro marco · O Despertar, ao concluir uma quest.'),
  ).toBeVisible();

  await firstQuest(page);
  const day = await apiToday(page.request);
  await sql(
    `insert into progress_events (kind, payload, day, seen, "updatedAt") values
     ('level_up', '{"level":10,"fromLevel":9,"xp":3600}', $1, true, now()),
     ('rank_up', '{"rank":1,"fromRank":0,"promotion":true,"xp":3600}', $1, true, now())`,
    [day],
  );
  const before = await (await page.request.get('/api/player/progress')).json();
  await reopen(page, '/perfil?aba=historico');

  const rows = page.locator('#innerProfile button.list');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('Promoção ao Rank D');
  await expect(rows.nth(1)).toContainText('Nível 10');
  await expect(rows.nth(2)).toContainText('O Despertar · Título liberado: O Desperto');
  await expect(rows.nth(2)).toContainText('+25 XP');

  await rows.nth(1).click();
  await expect(page.getByRole('dialog', { name: 'Nível 10' })).toContainText(
    '3600 XP acumulados para este nível.',
  );
  await page.getByRole('button', { name: 'Fechar' }).click();
  await rows.nth(0).click();
  const promotion = page.getByRole('dialog', { name: 'Promoção de Rank' });
  await expect(promotion).toContainText('Rank D · Aprendiz');
  await expect(promotion).toContainText('Nível 10 alcançado');
  await promotion.getByRole('button', { name: 'Rever' }).click();
  await expect(promotion).toBeVisible();
  await promotion.getByRole('button', { name: 'Continuar' }).click();

  const after = await (await page.request.get('/api/player/progress')).json();
  expect(after.totalXp).toBe(before.totalXp);
});

test('a janela de 760 px: uma coluna, sem rolagem horizontal', async ({ page }) => {
  await firstQuest(page);
  await page.setViewportSize({ width: 760, height: 900 });
  await enter(page, '/perfil');
  await expect(identity(page)).toBeVisible();

  const noOverflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    );
  expect(await noOverflow()).toBe(true);
  const left = await page.locator('.leftProfile').boundingBox();
  const center = await page.locator('#innerProfile').boundingBox();
  const side = await page.locator('.menuBox').boundingBox();
  expect(left && center && side).toBeTruthy();
  expect(Math.abs(left!.x - center!.x)).toBeLessThan(2);
  expect(Math.abs(left!.x - side!.x)).toBeLessThan(2);

  for (const tab of ['Atributos', 'Conquistas', 'Títulos', 'Histórico']) {
    await goTo(page, tab);
    await expect(page).toHaveURL(/aba=/);
    expect(await noOverflow()).toBe(true);
  }
  await page.screenshot({ path: 'test-results/profile-760.png', fullPage: true });
});

test('as telas nas duas resoluções de referência', async ({ page }) => {
  test.setTimeout(90_000);
  await firstQuest(page, 'Revisar anotações', { estimateMin: 60, priority: true });
  await firstQuest(page, 'Treino de força', { attribute: 'STR' });
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    for (const [aba, name] of [
      ['', 'resumo'],
      ['atributos', 'atributos'],
      ['conquistas', 'conquistas'],
      ['titulos', 'titulos'],
      ['historico', 'historico'],
    ]) {
      await reopen(page, aba ? `/perfil?aba=${aba}` : '/perfil');
      await expect(page.locator('#status')).toBeVisible();
      await expect(page.locator('#innerProfile section').first()).toBeVisible();
      await expect(page.locator('#innerProfile')).not.toContainText('Carregando…');
      await page.screenshot({
        path: `test-results/profile-${name}-${width}.png`,
        fullPage: true,
      });
    }
  }
});
