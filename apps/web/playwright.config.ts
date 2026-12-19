import { defineConfig, devices } from '@playwright/test';

// Rode com `npm run test:ui` na raiz: ele prepara o banco de teste, o build e estas variáveis.
const { UI_API_PORT: apiPort, UI_WEB_PORT: webPort, UI_SCREENSHOTS: screenshots } = process.env;
if (!apiPort || !webPort) throw new Error('Use `npm run test:ui` na raiz do projeto.');

export default defineConfig({
  testDir: './e2e',
  // Um worker: os testes dividem o mesmo banco, e o login tem limite de tentativas por minuto.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['line'], ['html', { open: 'never' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${webPort}`,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    screenshot: screenshots ? 'on' : 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node dist/main',
      cwd: '../api',
      url: `http://localhost:${apiPort}/api/health`,
      env: { PORT: apiPort, NODE_ENV: 'test' },
    },
    {
      command: `npx next start -p ${webPort}`,
      url: `http://localhost:${webPort}`,
    },
  ],
});
