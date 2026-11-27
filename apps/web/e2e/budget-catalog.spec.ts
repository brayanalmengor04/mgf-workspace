import { expect, test } from '@playwright/test';

const email = process.env.E2E_EMAIL ?? 'brayanalmengor300@gmail.com';
const password = process.env.E2E_PASSWORD;

test.describe('Presupuesto — catálogo', () => {
  test.beforeEach(() => {
    test.skip(!password, 'Define E2E_PASSWORD para probar el flujo autenticado.');
  });

  test('Agregar del catálogo en paso Distribución', async ({ page }) => {
    await page.goto('/app/login');
    await page.getByPlaceholder('correo@empresa.com').fill(email);
    await page.getByPlaceholder('Mínimo 6 caracteres').fill(password!);
    await page.getByRole('button', { name: 'Entrar al panel' }).click();
    await page.waitForURL(/\/app\//, { timeout: 25_000 });

    await page.goto('/app/budgets/new');
    await expect(page.getByRole('heading', { name: /Identidad|Nuevo/i })).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Siguiente' }).click();

    await page.getByTestId('import-catalog-btn').click();
    await expect(page.getByTestId('catalog-picker-modal')).toBeVisible({ timeout: 15_000 });

    const firstOption = page.locator('[data-testid^="catalog-option-"]').first();
    if (await firstOption.count()) {
      await firstOption.check();
      await page.getByTestId('catalog-picker-confirm').click();
      await expect(page.getByTestId('wizard-toast')).toContainText(/Se agregaron \d+ concepto\(s\) del catálogo/, {
        timeout: 15_000,
      });
    } else {
      await page.getByRole('button', { name: 'Cancelar' }).click();
    }
  });

  test('Sidebar alineado a grupos de producción', async ({ page }) => {
    await page.goto('/app/budgets');
    await expect(page.getByRole('button', { name: 'Módulo Presupuesto' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Calendario Financiero' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Conceptos frecuentes' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Plantillas' })).toBeVisible();
    await expect(page.getByAltText('QUOTIX')).toBeVisible();
    await expect(page.locator('.crm-sidebar a.crm-nav-item').first()).toBeVisible();
    await expect(page.locator('.crm-sidebar svg').first()).toBeVisible();
  });
});