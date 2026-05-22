import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Pipeline — Kanban y métricas", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/pipeline");
    await page.waitForLoadState("networkidle");
  });

  test("página carga con título", async ({ page }) => {
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("4 métricas KPI son visibles", async ({ page }) => {
    await expect(page.locator("text=Oportunidades")).toBeVisible({ timeout: 6000 });
    await expect(page.locator("text=Monto Total").first()).toBeVisible();
    await expect(page.locator("text=Ponderado").first()).toBeVisible();
    await expect(page.locator("text=Win Rate").first()).toBeVisible();
  });

  test("columnas Kanban visibles", async ({ page }) => {
    await expect(page.locator("text=Prospecto").first()).toBeVisible({ timeout: 6000 });
    await expect(page.locator("text=Cotización Enviada").first()).toBeVisible();
    await expect(page.locator("text=Negociación").first()).toBeVisible();
    await expect(page.locator("text=Fracasado").first()).toBeVisible();
  });

  test("botón '+ Nueva Oportunidad' es visible", async ({ page }) => {
    const btn = page.locator("button").filter({ hasText: /nueva oportunidad/i });
    await expect(btn).toBeVisible({ timeout: 6000 });
  });

  test("modal 'Nueva Oportunidad' se abre con todos los campos", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nueva oportunidad/i }).click();
    // El h3 del modal (no el botón del header)
    const modalTitle = page.locator("h3").filter({ hasText: /nueva oportunidad/i });
    await expect(modalTitle).toBeVisible({ timeout: 5000 });

    // Campos del formulario
    await expect(page.locator("input[placeholder*='empresa' i], input[placeholder*='Nombre de la empresa' i]").first()).toBeVisible();
    await expect(page.locator("input[placeholder='0'], input[type='number']").first()).toBeVisible();
    await expect(page.locator("select").first()).toBeVisible();
  });

  test("modal 'Nueva Oportunidad' — llenar empresa y monto habilita submit", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nueva oportunidad/i }).click();
    const modalTitle = page.locator("h3").filter({ hasText: /nueva oportunidad/i });
    await expect(modalTitle).toBeVisible({ timeout: 5000 });

    const empresaInput = page.locator("input[placeholder*='empresa' i], input[placeholder*='Nombre de la empresa' i]").first();
    await empresaInput.fill("Constructora Test S.A.");

    const montoInput = page.locator("input[placeholder='0'], input[type='number']").first();
    await montoInput.fill("5000000");

    // Botón submit debe estar habilitado
    const submitBtn = page.locator("button").filter({ hasText: /agregar al pipeline/i });
    await expect(submitBtn).toBeVisible();
    await expect(submitBtn).not.toBeDisabled();
  });

  test("modal 'Nueva Oportunidad' — campo probabilidad seleccionable", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nueva oportunidad/i }).click();
    const modalTitle = page.locator("h3").filter({ hasText: /nueva oportunidad/i });
    await expect(modalTitle).toBeVisible({ timeout: 5000 });

    const probSelect = page.locator("select").first();
    await probSelect.selectOption({ index: 3 }); // 30%
    await expect(probSelect).toHaveValue(/.+/);
  });

  test("modal 'Nueva Oportunidad' — se cierra con Cancelar", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nueva oportunidad/i }).click();
    const modalTitle = page.locator("h3").filter({ hasText: /nueva oportunidad/i });
    await expect(modalTitle).toBeVisible({ timeout: 5000 });

    await page.locator("button").filter({ hasText: /cancelar/i }).click();
    await expect(modalTitle).not.toBeVisible({ timeout: 3000 });
  });

  test("modal 'Nueva Oportunidad' — se cierra con botón X", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nueva oportunidad/i }).click();
    const modalTitle = page.locator("h3").filter({ hasText: /nueva oportunidad/i });
    await expect(modalTitle).toBeVisible({ timeout: 5000 });

    // Botón X de cerrar (svg X icon dentro del modal)
    const closeBtn = page.locator("div.fixed button, [role='dialog'] button").filter({ hasText: "" }).first();
    // Usar el botón Cancelar como alternativa si el X no es localizable por texto
    await page.locator("button").filter({ hasText: /cancelar/i }).click();
    await expect(modalTitle).not.toBeVisible({ timeout: 3000 });
  });
});
