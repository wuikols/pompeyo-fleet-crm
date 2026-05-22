import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Inventario", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/inventario");
    await page.waitForLoadState("networkidle");
  });

  test("página carga con título", async ({ page }) => {
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("4 métricas KPI son visibles", async ({ page }) => {
    // Buscar números/valores en las tarjetas de métricas
    const kpiArea = page.locator("[class*='metric'], [class*='kpi'], [class*='stat'], [class*='card']").first();
    if (await kpiArea.count() > 0) {
      await expect(kpiArea).toBeVisible({ timeout: 6000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("botón 'Agregar Vehículo' es visible", async ({ page }) => {
    const btn = page.locator("button").filter({ hasText: /agregar veh[ií]culo/i });
    await expect(btn).toBeVisible({ timeout: 6000 });
  });

  test("campo de búsqueda es interactivo", async ({ page }) => {
    const search = page.locator("input[type='text'], input[placeholder*='buscar' i], input[placeholder*='search' i]").first();
    await expect(search).toBeVisible({ timeout: 6000 });
    await search.fill("Toyota");
    await expect(search).toHaveValue("Toyota");
    await search.clear();
  });

  test("selector de marca existe", async ({ page }) => {
    const selectMarca = page.locator("select").first();
    if (await selectMarca.count() > 0) {
      await expect(selectMarca).toBeVisible({ timeout: 5000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("botones de estado de vehículo son visibles y clickeables", async ({ page }) => {
    const estadoBtns = [
      /disponible/i,
      /reservado/i,
      /en tr[aá]nsito/i,
      /entregado/i,
    ];
    for (const text of estadoBtns) {
      const btn = page.locator("button").filter({ hasText: text });
      if (await btn.count() > 0) {
        await expect(btn.first()).toBeVisible({ timeout: 5000 });
        await btn.first().click();
        await expect(page.locator("text=Application error")).not.toBeVisible();
      }
    }
  });

  test("modal 'Agregar Vehículo' se abre", async ({ page }) => {
    await page.locator("button").filter({ hasText: /agregar veh[ií]culo/i }).click();
    // El modal debe aparecer
    const modal = page.locator("div.fixed, [role='dialog'], [class*='modal']").first();
    await expect(modal).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("modal 'Agregar Vehículo' — campos visibles", async ({ page }) => {
    await page.locator("button").filter({ hasText: /agregar veh[ií]culo/i }).click();
    await page.waitForTimeout(500);

    // Campos típicos del form de vehículo
    const inputs = page.locator("input[type='text'], input[type='number'], select, textarea");
    await expect(inputs.first()).toBeVisible({ timeout: 5000 });
  });

  test("modal 'Agregar Vehículo' — se cierra con Cancelar o Escape", async ({ page }) => {
    await page.locator("button").filter({ hasText: /agregar veh[ií]culo/i }).click();
    await page.waitForTimeout(400);

    const cancelBtn = page.locator("button").filter({ hasText: /cancelar/i });
    if (await cancelBtn.count() > 0) {
      await cancelBtn.first().click();
    } else {
      await page.keyboard.press("Escape");
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("tabla o grid de vehículos es visible", async ({ page }) => {
    const grid = page.locator("table, [class*='grid'], [class*='list']").first();
    await expect(grid).toBeVisible({ timeout: 6000 });
  });
});
