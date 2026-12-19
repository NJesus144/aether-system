import { expect, test, type Page } from '@playwright/test';
import { controlClock, createQuest, enter, resetDb, today as apiToday } from './support/aether';

test.beforeEach(async ({ request }) => {
  await resetDb();
  const day = await apiToday(request);
  await createQuest(request, { title: 'Implementar busca híbrida', date: day });
});

/** Registra cada valor que `data-shift` assume no `<html>` durante a página. */
const recordShifts = () => {
  const seen: string[] = [];
  (window as unknown as { __shifts: string[] }).__shifts = seen;
  new MutationObserver(() => {
    const value = document.documentElement.dataset.shift;
    if (value && seen[seen.length - 1] !== value) seen.push(value);
  }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-shift'] });
};
const shifts = (page: Page) =>
  page.evaluate(() => (window as unknown as { __shifts: string[] }).__shifts);

const enterButton = (page: Page) => page.getByRole('button', { name: 'Foco absoluto' });
const panel = (page: Page) => page.locator('.absoluteFocus');
const header = (page: Page) => page.locator('#mainHeader');

async function goAbsolute(page: Page) {
  await enterButton(page).click();
  await expect(page.locator('body')).toHaveClass(/absolute/);
  await expect(page.locator('html')).not.toHaveAttribute('data-shift', /.+/);
}

test('entrar: o body ganha absolute, o painel aparece e o cronômetro continua do mesmo ponto', async ({
  page,
}) => {
  const clock = await controlClock(page);
  await enter(page);
  await page.getByRole('button', { name: 'Iniciar foco' }).click();
  await clock.advance(3000);
  await expect(page.locator('#digits')).toHaveText('24:57');

  await goAbsolute(page);
  await expect(panel(page).getByRole('heading', { name: 'Foco absoluto' })).toBeFocused();
  await expect(panel(page).getByRole('button', { name: 'Sair do foco absoluto' })).toBeVisible();
  await expect(page.locator('#digits')).toHaveText('24:57');
  await expect(page.getByText(/^Em concentração · /)).toBeVisible();

  await clock.advance(1000);
  await expect(page.locator('#digits')).toHaveText('24:56');
  // Layout: jogador, próxima conquista, encerrar dia, resumo e missões.
  await expect(page.getByText(/^Rank /)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Próxima conquista' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Encerrar dia' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Missões diárias' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nova quest' })).toBeVisible();
});

test('cabeçalho: ponteiro no topo revela, descer fecha', async ({ page }) => {
  await enter(page);
  await goAbsolute(page);
  await expect(header(page)).not.toHaveClass(/revealed/);
  await expect(header(page).getByRole('button', { name: 'Sair do foco absoluto' })).toBeAttached();

  await page.mouse.move(300, 300);
  await page.mouse.move(300, 4);
  await expect(header(page)).toHaveClass(/revealed/);
  await expect(page.locator('#menuHandle')).toHaveAttribute('aria-expanded', 'true');
  await expect(header(page)).toBeInViewport();

  await page.mouse.move(300, 400);
  await expect(header(page)).not.toHaveClass(/revealed/);
  await expect(page.locator('#menuHandle')).toHaveAttribute('aria-expanded', 'false');
});

test('cabeçalho: clicar fora fecha', async ({ page }) => {
  await enter(page);
  await goAbsolute(page);
  await page.mouse.move(300, 4);
  await expect(header(page)).toHaveClass(/revealed/);
  await page.locator('#app').click({ position: { x: 5, y: 300 } });
  await expect(header(page)).not.toHaveClass(/revealed/);
});

test('navegar fecha o cabeçalho revelado, inclusive clicando na tela atual', async ({ page }) => {
  await enter(page);
  await goAbsolute(page);
  await page.mouse.move(300, 4);
  await expect(header(page)).toHaveClass(/revealed/);
  await header(page).getByRole('button', { name: 'Hoje' }).click();
  await expect(header(page)).not.toHaveClass(/revealed/);

  await page.mouse.move(300, 4);
  await expect(header(page)).toHaveClass(/revealed/);
  await header(page).getByRole('button', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(header(page)).not.toHaveClass(/revealed/);
});

test('clicar no relógio do foco no cabeçalho volta para Hoje e fecha o cabeçalho', async ({
  page,
}) => {
  await enter(page);
  await page.getByRole('button', { name: 'Iniciar foco' }).click();
  await goAbsolute(page);
  await page.mouse.move(300, 4);
  await header(page).getByRole('button', { name: 'Dashboard' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.mouse.move(300, 300);
  await page.mouse.move(300, 4);
  await expect(header(page)).toHaveClass(/revealed/);
  await header(page).getByRole('button', { name: 'Voltar ao foco' }).click();
  await expect(page).not.toHaveURL(/dashboard/);
  await expect(header(page)).not.toHaveClass(/revealed/);
});

test('Esc fecha o cabeçalho revelado; Esc de novo sai do modo absoluto', async ({ page }) => {
  await enter(page);
  await goAbsolute(page);
  await page.mouse.move(300, 4);
  await expect(header(page)).toHaveClass(/revealed/);

  await page.keyboard.press('Escape');
  await expect(header(page)).not.toHaveClass(/revealed/);
  await expect(page.locator('body')).toHaveClass(/absolute/);
  await expect(page.locator('#app')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/absolute/);
});

test('Esc com um diálogo aberto fecha só o diálogo', async ({ page }) => {
  await enter(page);
  await goAbsolute(page);
  await page.getByRole('button', { name: 'Nova quest' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('body')).toHaveClass(/absolute/);
});

test('Esc no modo reduzido sai primeiro do modo reduzido', async ({ page }) => {
  await enter(page);
  await goAbsolute(page);
  await panel(page).getByRole('button', { name: 'Modo reduzido' }).click();
  await expect(page.locator('body')).toHaveClass(/mini/);
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/mini/);
  await expect(page.locator('body')).toHaveClass(/absolute/);
});

test('movimento reduzido: a troca é direta, sem data-shift', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(recordShifts);
  await enter(page);
  await goAbsolute(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/absolute/);
  expect(await shifts(page)).toEqual([]);
});

test('movimento reduzido das Configurações também troca direto', async ({ page }) => {
  await page.addInitScript(recordShifts);
  await enter(page);
  await page.getByRole('button', { name: 'Configurações', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Visual', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Movimento').selectOption({ label: 'Reduzido' });
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('body')).toHaveClass(/still/);
  await goAbsolute(page);
  expect(await shifts(page)).toEqual([]);
});

test('transição: entrar marca red e sair marca blue; o foco vai para o botão', async ({ page }) => {
  await page.addInitScript(recordShifts);
  await enter(page);
  await goAbsolute(page);
  await panel(page).getByRole('button', { name: 'Sair do foco absoluto' }).click();
  await expect(page.locator('body')).not.toHaveClass(/absolute/);
  await expect(page.locator('html')).not.toHaveAttribute('data-shift', /.+/);
  await expect(page.locator('body')).toHaveClass(/bg0/);
  await expect(enterButton(page)).toBeFocused();
  expect(await shifts(page)).toEqual(['red', 'blue']);
});

test('dois cliques rápidos no botão fazem uma troca só', async ({ page }) => {
  await page.addInitScript(recordShifts);
  await enter(page);
  await enterButton(page).dblclick({ delay: 0 });
  await expect(page.locator('body')).toHaveClass(/absolute/);
  await expect(page.locator('html')).not.toHaveAttribute('data-shift', /.+/);
  await page.waitForTimeout(500);
  await expect(page.locator('body')).toHaveClass(/absolute/);
  expect(await shifts(page)).toEqual(['red']);
});

test('o modo absoluto não persiste ao recarregar', async ({ page }) => {
  await enter(page);
  await goAbsolute(page);
  await page.reload();
  await page.getByRole('button', { name: 'Acessar painel' }).click();
  await expect(page.locator('body')).not.toHaveClass(/absolute/);
});
