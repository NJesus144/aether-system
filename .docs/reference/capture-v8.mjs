import { createRequire } from 'node:module';
const require = createRequire('/home/nalbertjesus/projects/aether-system/apps/web/package.json');
const { chromium } = require('@playwright/test');
const [W, H] = process.argv[2].split('x').map(Number);
const OUT = '/home/nalbertjesus/projects/aether-system/.docs/reference/screens/' + process.argv[2];
require('fs').mkdirSync(OUT, { recursive: true });
const URL = 'file:///home/nalbertjesus/projects/aether-system/.docs/reference/aether-codex/preview/aether-v8.html';
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: W, height: H } });
let n = 0;
const wait = (ms) => p.waitForTimeout(ms);
const shot = async (name, full = false) => { n++; await p.screenshot({ path: `${OUT}/${String(n).padStart(2,'0')}-${name}.jpg`, fullPage: full, type: 'jpeg', quality: 82 }); };
const fresh = async () => { await p.goto(URL); await wait(1300); };
const esc = async () => { await p.keyboard.press('Escape'); await wait(450); };
const nav = async (t) => { await p.locator('#nav button', { hasText: t }).click(); await wait(600); };
const click = async (t, opts = {}) => { await p.getByRole('button', { name: t, exact: !!opts.exact }).first().click({ timeout: 3000 }); await wait(opts.wait ?? 600); };
const step = async (name, fn) => { try { await fn(); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); await esc(); } };
const cfgBtn = () => p.locator('button[aria-label="Configurações"], button[title="Configurações"]').first();

await fresh(); await shot('boas-vindas');
await esc(); await shot('hoje'); await shot('hoje-pagina-inteira', true);
await step('nova-quest', async () => { await click('NOVA QUEST'); await shot('hoje-nova-quest'); await shot('hoje-nova-quest-inteira', true); await esc(); });
await step('menu-quest', async () => { await p.getByRole('button', { name: 'Opções de Publicar artigo no LinkedIn' }).click(); await wait(500); await shot('hoje-menu-da-quest'); await esc(); });
await step('selecionar', async () => { await p.locator('button.qname', { hasText: 'Publicar artigo' }).click(); await wait(500); await shot('hoje-quest-selecionada'); await esc(); });
await step('proxima-conquista', async () => { await click('PRÓXIMA CONQUISTA'); await shot('hoje-proxima-conquista'); await esc(); await nav('Hoje'); });
await step('tempo-manual', async () => { await click('Tempo manual'); await shot('foco-tempo-manual'); await esc(); });
await step('menu-foco', async () => { await p.getByRole('button', { name: 'Trocar quest · Em foco' }).click(); await wait(500); await shot('foco-menu-sessao'); await esc(); });
await step('reduzido', async () => { await click('Modo reduzido', { wait: 900 }); await shot('foco-modo-reduzido'); await esc(); await fresh(); await esc(); });
await step('absoluto', async () => { await click('FOCO ABSOLUTO', { wait: 350 }); await shot('absoluto-transicao'); await wait(1500); await shot('absoluto'); await shot('absoluto-inteira', true);
  await p.mouse.move(W/2, 5); await wait(600); await shot('absoluto-menu-revelado'); });
await fresh(); await esc();
await step('pausar', async () => { await click('PAUSAR'); await shot('foco-pausado'); });
await step('encerrar-dia', async () => { await click('Encerrar dia'); await shot('encerrar-dia'); await shot('encerrar-dia-inteira', true); await esc(); });
await step('resumo-dia', async () => { await click('Resumo do dia'); await shot('resumo-do-dia'); await esc(); });
await step('amanha', async () => { await click('Amanhã', { exact: true }); await shot('amanha'); });
await step('sem-data', async () => { await click('Sem data', { exact: true }); await shot('sem-data'); });

await fresh(); await esc(); await nav('Dashboard');
await shot('dash-visao-geral'); await shot('dash-visao-geral-inteira', true);
await step('dash-dia', async () => { await p.locator('button:visible', { hasText: /^18$/ }).first().click(); await wait(500); await shot('dash-detalhe-do-dia'); await esc(); });
await step('dash-insight', async () => { await click('1 quest adiada três vezes ou mais'); await shot('dash-evidencia-insight'); await esc(); });
await step('dash-categoria', async () => { await p.getByRole('button', { name: /^Engenharia de IA 5h/ }).first().click(); await wait(500); await shot('dash-categoria'); await esc(); });
await step('dash-periodo', async () => { await click('Semana atual'); await shot('dash-periodo'); await esc(); });
await step('dash-filtros', async () => { await click('Filtros'); await shot('dash-filtros'); await esc(); });
await step('dash-metas', async () => { await click('Gerenciar'); await shot('dash-gerenciar-metas'); await esc(); });
for (const t of ['Execução', 'Diagnóstico']) await step('dash-' + t, async () => { await click(t, { exact: true }); await shot('dash-' + t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')); await shot('dash-' + t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + '-inteira', true); });

await nav('Perfil'); await shot('perfil-resumo'); await shot('perfil-resumo-inteira', true);
for (const t of ['Atributos', 'Conquistas', 'Títulos', 'Histórico']) await step('perfil-' + t, async () => { await click(t, { exact: true }); const k = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); await shot('perfil-' + k); await shot('perfil-' + k + '-inteira', true); });
await step('perfil-ranks', async () => { await click('Resumo', { exact: true }); await click('Ver todos os Ranks'); await shot('perfil-todos-os-ranks'); await esc(); });
await step('perfil-conquista', async () => { await p.getByRole('button', { name: /^Formação do Núcleo Dourado/ }).first().click(); await wait(500); await shot('perfil-detalhe-conquista'); await esc(); });
await step('perfil-titulo', async () => { await p.getByRole('button', { name: /^O Desperto/ }).first().click(); await wait(500); await shot('perfil-titulo-equipado'); await esc(); });

for (const [i, t] of ['Foco', 'Visual', 'Sons', 'Categorias', 'Metas', 'Outros', 'Backup'].entries()) await step('cfg-' + t, async () => {
  if (i === 0) { await cfgBtn().click(); await wait(600); } else await click(t, { exact: true });
  await shot('config-' + t.toLowerCase()); });
await esc();

const demo = async (s) => { await p.locator('button.demo').click(); await wait(400); await p.locator('dialog button.list', { hasText: s }).click(); await wait(900); await shot('cenario-' + s.toLowerCase().replace(/[^a-z]+/g,'-') + '-ao-carregar'); for (let k=0;k<3;k++) if (await p.$eval('dialog', d => d.open)) await esc(); };
await step('primeiro-uso', async () => { await fresh(); await esc(); await demo('Primeiro uso'); await nav('Hoje'); await shot('cenario-primeiro-uso'); await nav('Perfil'); await shot('cenario-primeiro-uso-perfil'); });
await step('sem-dados', async () => { await demo('Sem dados'); await nav('Dashboard'); await shot('cenario-sem-dados-dashboard'); await nav('Hoje'); await shot('cenario-sem-dados-hoje'); });
await step('promocao', async () => { await fresh(); await esc(); await p.locator('button.demo').click(); await wait(400); await click('Rever promoção', { wait: 700 }); await shot('promocao-rank-1'); await wait(1300); await shot('promocao-rank-2'); await wait(2500); await shot('promocao-rank-3'); await esc(); });
await step('conquista', async () => { await fresh(); await esc(); await demo('Conquista épica'); await nav('Hoje'); await shot('cenario-conquista-epica-hoje');
  await click('Tempo manual'); await shot('cenario-conquista-epica-tempo-manual'); });
await b.close();
console.log('ok', n);
