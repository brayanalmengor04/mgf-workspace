import { expect, test } from '@playwright/test';

const email = process.env.E2E_EMAIL ?? 'brayanalmengor300@gmail.com';
const password = process.env.E2E_PASSWORD;

test.describe('QUOTIX CRM', () => {
  test('detalle presupuesto SSR sin error getStaticPaths', async ({ page }) => {
    await page.goto('/app/budgets/1');
    await expect(page).not.toHaveTitle(/GetStaticPathsRequired/i);
    await expect(page).toHaveTitle(/QUOTIX/i);
  });

  test('login muestra marca QUOTIX, no MGF Workspace', async ({ page }) => {
    await page.goto('/app/login');
    await expect(page).toHaveTitle(/QUOTIX/i);
    await expect(page.getByText('Ingresa a QUOTIX')).toBeVisible();
    await expect(page.getByText('MGF', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Workspace', { exact: true })).toHaveCount(0);
  });

  test('abrir presupuesto desde listado', async ({ page }) => {
    test.skip(!password, 'Define E2E_PASSWORD en el entorno para probar login.');

    await page.goto('/app/login');
    await page.getByPlaceholder('correo@empresa.com').fill(email);
    await page.getByPlaceholder('Mínimo 6 caracteres').fill(password!);
    await page.getByRole('button', { name: 'Entrar al panel' }).click();
    await page.waitForURL(/\/app\/(dashboard|budgets)/, { timeout: 20_000 });

    await page.goto('/app/budgets');
    await expect(page.getByText('QUOTIX')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Módulo Presupuesto' })).toBeVisible();

    const firstOpen = page.getByRole('link', { name: /^PRES-/ }).first();
    await expect(firstOpen).toBeVisible({ timeout: 15_000 });
    await firstOpen.click();
    await expect(page).toHaveURL(/\/app\/budgets\/\d+/, { timeout: 15_000 });
    await expect(page.getByText('GetStaticPathsRequired')).toHaveCount(0);
  });
});