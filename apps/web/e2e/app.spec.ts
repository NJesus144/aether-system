import { expect, test } from '@playwright/test';
import { resetDb } from './support/aether';

// O primeiro teste parte de um app recém-criado (primeiro acesso pendente); o segundo liga o onboarding.
test.beforeEach(async () => {
  await resetDb({ onboarded: false });
});

test('a casca abre com o aviso de boas-vindas, que fecha com Esc', async ({ page }) => {
  await page.goto('/');
  const welcome = page.getByRole('dialog', { name: /Aviso/ });
  await expect(welcome).toBeVisible();
  await expect(welcome.getByText('[Bem-vindo, jogador.]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(welcome).toBeHidden();
});

test('o aviso aparece só na abertura da página, não na troca de tela', async ({
  page,
  request,
}) => {
  // O "Primeiro acesso" abriria depois das boas-vindas; aqui o foco é só o aviso.
  await request.patch('/api/player', { data: { onboarded: true } });
  await page.goto('/');
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  await page.getByRole('button', { name: 'Perfil' }).click();
  await expect(page.getByRole('heading', { name: 'Perfil' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: 'Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('a web fala com a API, e a API com o banco', async ({ request }) => {
  const response = await request.get('/api/health');
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({ database: 'up' });
});
