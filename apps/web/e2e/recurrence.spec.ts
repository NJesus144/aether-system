import { expect, test, type Page } from '@playwright/test';
import {
  clearPlans,
  clearQuests,
  clearSeries,
  createQuest,
  enter,
  shift,
  sql,
  today as apiToday,
} from './support/aether';

test.beforeEach(async ({ request }) => {
  await clearQuests(request);
  await clearPlans();
  await request.patch('/api/player', { data: { onboarded: true } });
});

test.afterEach(async ({ request }) => {
  await clearQuests(request);
  await clearSeries();
});

const weekdayOf = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();
const WEEKDAY_LABELS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Linhas de uma quest na lista do dia (o botão de concluir existe uma vez por linha pendente). */
const pending = (page: Page, title: string) =>
  page.getByRole('button', { name: `Concluir ${title}`, exact: true });
const rowName = (page: Page, title: string) =>
  page.getByRole('button', { name: new RegExp(`^${title} `) });

async function openNewQuest(page: Page, title: string) {
  await page.getByRole('button', { name: 'Nova quest' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nova quest' });
  await dialog.getByLabel('Título').fill(title);
  await dialog.getByText('Detalhes e recorrência').click();
  return dialog;
}

async function dayList(request: Page['request'], day: string) {
  return (await (await request.get(`/api/quests?day=${day}`)).json()) as Array<{
    id: number;
    title: string;
    status: string;
    date: string;
  }>;
}

test('uma quest diária aparece uma vez por dia, mesmo navegando várias vezes', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await enter(page);
  const dialog = await openNewQuest(page, 'Devocional diário');
  await dialog.getByLabel('Repetição').selectOption('daily');
  await dialog.getByRole('button', { name: 'Salvar quest' }).click();
  await expect(dialog).toBeHidden();
  await expect(pending(page, 'Devocional diário')).toHaveCount(1);
  await expect(page.getByText('Recorrente')).toBeVisible();

  for (let i = 0; i < 3; i++) {
    await page.goto(`/?dia=${shift(day, 1)}`);
    await expect(pending(page, 'Devocional diário')).toHaveCount(1);
    await page.goto(`/?dia=${day}`);
    await expect(pending(page, 'Devocional diário')).toHaveCount(1);
  }
  expect(await dayList(request, shift(day, 1))).toHaveLength(1);
});

test('série em dias específicos com primeira data fora deles mostra o aviso da frequência', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  const other = (weekdayOf(day) + 2) % 7;
  await enter(page);
  const dialog = await openNewQuest(page, 'Corrida');
  await dialog.getByLabel('Repetição').selectOption('days');
  await dialog.getByLabel(WEEKDAY_LABELS[weekdayOf(day)], { exact: true }).uncheck();
  await dialog.getByLabel(WEEKDAY_LABELS[other], { exact: true }).check();
  await dialog.getByRole('button', { name: 'Salvar quest' }).click();
  await expect(page.getByText('A primeira data precisa coincidir com a frequência.')).toBeVisible();
  await expect(dialog).toBeVisible();

  // A API também recusa uma série semanal cuja primeira data não é o dia escolhido.
  const response = await request.post('/api/quests', {
    data: {
      title: 'Semanal torta',
      date: day,
      recurrence: { frequency: 'weekly', weekdays: [other] },
    },
  });
  expect(response.status()).toBe(400);
  expect(((await response.json()) as { code: string }).code).toBe('SERIES_FIRST_MISMATCH');
});

test('B15: série com primeira data no passado já tem os dias passados', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await enter(page);
  const dialog = await openNewQuest(page, 'Treino');
  await dialog.getByLabel('Data', { exact: true }).fill(shift(day, -3));
  await dialog.getByLabel('Repetição').selectOption('daily');
  await dialog.getByRole('button', { name: 'Salvar quest' }).click();
  await expect(dialog).toBeHidden();

  const rows = await sql(`select date from quests where title = 'Treino' order by date`);
  expect(rows.map((r) => r.date)).toEqual([-3, -2, -1, 0].map((n) => shift(day, n)));
  await page.goto(`/?dia=${shift(day, -2)}`);
  await expect(pending(page, 'Treino')).toHaveCount(1);
});

test('concluir a ocorrência de hoje não afeta a de amanhã', async ({ page, request }) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Leitura', date: day, recurrence: { frequency: 'daily' } });
  await enter(page);
  await pending(page, 'Leitura').click();
  await expect(pending(page, 'Leitura')).toHaveCount(0);
  await page.goto(`/?dia=${shift(day, 1)}`);
  await expect(pending(page, 'Leitura')).toHaveCount(1);
});

test('B16: pular a ocorrência de amanhã a remove e ela não volta ao recarregar', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Alongar', date: day, recurrence: { frequency: 'daily' } });
  await enter(page, `/?dia=${shift(day, 1)}`);
  await rowName(page, 'Alongar').click();
  const dialog = page.getByRole('dialog', { name: 'Detalhes da quest' });
  await dialog.getByText('Organizar e gerenciar').click();
  await dialog.getByRole('button', { name: 'Pular esta data' }).click();
  await expect(dialog).toBeHidden();
  await expect(pending(page, 'Alongar')).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Nova quest' })).toBeVisible();
  await expect(pending(page, 'Alongar')).toHaveCount(0);
  await page.goto(`/?dia=${shift(day, 2)}`);
  await expect(pending(page, 'Alongar')).toHaveCount(1);
});

test('editar esta e as futuras muda o título dali em diante sem duplicar ocorrências', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Estudo', date: day, recurrence: { frequency: 'daily' } });
  await dayList(request, shift(day, 1));
  await enter(page, `/?dia=${shift(day, 1)}`);
  await rowName(page, 'Estudo').click();
  await page
    .getByRole('dialog', { name: 'Detalhes da quest' })
    .getByRole('button', { name: 'Editar' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Editar quest' });
  await dialog.getByLabel('Aplicar a').selectOption('future');
  await dialog.getByLabel('Título').fill('Estudo novo');
  await dialog.getByRole('button', { name: 'Salvar quest' }).click();
  await expect(dialog).toBeHidden();

  for (const n of [1, 2]) {
    await page.goto(`/?dia=${shift(day, n)}`);
    await expect(pending(page, 'Estudo novo')).toHaveCount(1);
    await expect(pending(page, 'Estudo')).toHaveCount(0);
  }
  await page.goto(`/?dia=${day}`);
  await expect(pending(page, 'Estudo')).toHaveCount(1);
  await expect(pending(page, 'Estudo novo')).toHaveCount(0);
});

test('B9: levar "esta e as futuras" para um dia anterior não duplica ocorrências', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Diário', date: day, recurrence: { frequency: 'daily' } });
  for (const n of [1, 2]) await dayList(request, shift(day, n));
  await enter(page, `/?dia=${shift(day, 1)}`);
  await rowName(page, 'Diário').click();
  await page
    .getByRole('dialog', { name: 'Detalhes da quest' })
    .getByRole('button', { name: 'Editar' })
    .click();
  const dialog = page.getByRole('dialog', { name: 'Editar quest' });
  await dialog.getByLabel('Aplicar a').selectOption('future');
  await dialog.getByLabel('Data', { exact: true }).fill(day);
  await dialog.getByRole('button', { name: 'Salvar quest' }).click();
  await expect(dialog).toBeHidden();

  for (const n of [0, 1, 2, 3]) {
    await page.goto(`/?dia=${shift(day, n)}`);
    await expect(pending(page, 'Diário')).toHaveCount(1);
  }
});

test('encerrar a série na ocorrência de hoje tira amanhã e mantém as concluídas', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, {
    title: 'Oração',
    date: shift(day, -1),
    recurrence: { frequency: 'daily' },
  });
  const [yesterday] = await dayList(request, shift(day, -1));
  // Concluída ontem (a API concluiria "hoje" e traria a quest para hoje, regra B3).
  await sql(`update quests set "doneOn" = $1, "xpBase" = 10 where id = $2`, [
    shift(day, -1),
    yesterday.id,
  ]);
  await dayList(request, shift(day, 1));
  await enter(page);
  await rowName(page, 'Oração').click();
  const dialog = page.getByRole('dialog', { name: 'Detalhes da quest' });
  await dialog.getByText('Organizar e gerenciar').click();
  await dialog.getByRole('button', { name: 'Encerrar série' }).click();
  await expect(dialog).toBeHidden();

  await page.goto(`/?dia=${shift(day, 1)}`);
  await expect(page.getByRole('button', { name: 'Nova quest' })).toBeVisible();
  await expect(rowName(page, 'Oração')).toHaveCount(0);
  await page.goto(`/?dia=${shift(day, -1)}`);
  await expect(page.getByRole('button', { name: 'Desfazer Oração', exact: true })).toBeVisible();
  await page.goto(`/?dia=${day}`);
  await expect(pending(page, 'Oração')).toHaveCount(1);
});

test('app sem abrir por 3 dias: ao abrir, cada dia tem sua ocorrência pendente', async ({
  page,
  request,
}) => {
  const day = await apiToday(request);
  await createQuest(request, { title: 'Meditar', date: day, recurrence: { frequency: 'daily' } });
  await sql(`update series set first = $1 where title = 'Meditar'`, [shift(day, -3)]);
  await sql(`update players set "lastDay" = $1`, [shift(day, -3)]);

  await enter(page);
  const rows = await sql(`select date from quests where title = 'Meditar' order by date`);
  expect(rows.map((r) => r.date)).toEqual([-3, -2, -1, 0].map((n) => shift(day, n)));
  await page.goto(`/?dia=${shift(day, -2)}`);
  await expect(pending(page, 'Meditar')).toHaveCount(1);
});
