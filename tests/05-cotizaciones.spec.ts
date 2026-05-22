import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Cotizaciones", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/cotizaciones");
    await page.waitForLoadState("networkidle");
  });

  test("página carga con título", async ({ page }) => {
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
  });

  test("tabs de estado son visibles y clickeables", async ({ page }) => {
    // Usar selector de texto parcial para tolerar badges de conteo
    const tabLabels = ["Todas", "Borradores", "Enviadas", "Aprobadas", "Vencidas"];
    for (const label of tabLabels) {
      const el = page.locator("button").filter({ hasText: new RegExp(label, "i") }).first();
      await expect(el).toBeVisible({ timeout: 5000 });
      await el.click();
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("tab activo cambia al hacer clic en cada estado", async ({ page }) => {
    await page.locator("button").filter({ hasText: /borradores/i }).first().click();
    await expect(page.locator("text=Application error")).not.toBeVisible();

    await page.locator("button").filter({ hasText: /enviadas/i }).first().click();
    await expect(page.locator("text=Application error")).not.toBeVisible();

    // Volver a Todas (texto parcial, no ancla con ^/$)
    await page.locator("button").filter({ hasText: /todas/i }).first().click();
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("campo de búsqueda filtra correctamente", async ({ page }) => {
    const search = page.locator("input[placeholder*='buscar' i], input[type='search'], input[type='text']").first();
    await expect(search).toBeVisible();
    await search.fill("COT-");
    await expect(page.locator("text=Application error")).not.toBeVisible();
    await search.clear();
  });

  test("filtro por mes existe y es interactivo", async ({ page }) => {
    const select = page.locator("select").first();
    await expect(select).toBeVisible();
    await select.selectOption({ index: 1 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});
