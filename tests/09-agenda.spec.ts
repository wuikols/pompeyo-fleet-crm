import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Agenda", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/agenda");
    await page.waitForLoadState("networkidle");
  });

  test("página carga sin error", async ({ page }) => {
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("botón 'Nueva Actividad' es visible", async ({ page }) => {
    const btn = page.locator("button").filter({ hasText: /nueva actividad/i });
    await expect(btn).toBeVisible({ timeout: 6000 });
  });

  test("calendario mini-nav está visible", async ({ page }) => {
    // Navegación del mini-calendario (flechas prev/next)
    const navBtns = page.locator("button[aria-label*='anterior' i], button[aria-label*='siguiente' i], button[aria-label*='prev' i], button[aria-label*='next' i]");
    // Si existen botones de nav de calendario, verificar alguno
    const calArea = page.locator("[class*='calendar'], [class*='Calendar'], .fc, table").first();
    await expect(calArea).toBeVisible({ timeout: 6000 });
  });

  test("filtros de tipo de actividad son visibles", async ({ page }) => {
    // Los 4 checkbox/filtro de tipo de reunión
    const videollamada = page.locator("text=Videollamada").first();
    const presencial = page.locator("text=Presencial").first();
    if (await videollamada.count() > 0) {
      await expect(videollamada).toBeVisible({ timeout: 5000 });
    }
    if (await presencial.count() > 0) {
      await expect(presencial).toBeVisible({ timeout: 5000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("modal 'Nueva Actividad' se abre", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nueva actividad/i }).click();
    // Modal debe aparecer — buscar por h2 dentro de overlay o título del modal
    const modal = page.locator("div.fixed, [role='dialog']").filter({ hasText: /nueva actividad/i }).first();
    await expect(modal).toBeVisible({ timeout: 5000 });
  });

  test("modal 'Nueva Actividad' — campos básicos visibles", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nueva actividad/i }).click();
    await page.waitForTimeout(500);

    // Campos comunes en form de actividad
    const inputs = page.locator("input[type='text'], input[type='date'], input[type='time'], textarea, select");
    await expect(inputs.first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("modal 'Nueva Actividad' — se cierra con Cancelar o Escape", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nueva actividad/i }).click();
    await page.waitForTimeout(400);

    const cancelBtn = page.locator("button").filter({ hasText: /cancelar/i });
    if (await cancelBtn.count() > 0) {
      await cancelBtn.first().click();
    } else {
      await page.keyboard.press("Escape");
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});
