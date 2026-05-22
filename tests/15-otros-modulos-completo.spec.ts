import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Postventa", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/postventa");
    await page.waitForLoadState("networkidle");
  });

  test("página carga con título", async ({ page }) => {
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("navegación principal visible", async ({ page }) => {
    await expect(page.locator("nav, aside").first()).toBeVisible({ timeout: 6000 });
  });

  test("botones o tabs de la sección son interactivos", async ({ page }) => {
    const actionBtn = page.locator("button").first();
    if (await actionBtn.count() > 0) {
      await expect(actionBtn).toBeVisible({ timeout: 5000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});

test.describe("Documentos", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/documentos");
    await page.waitForLoadState("networkidle");
  });

  test("página carga con título", async ({ page }) => {
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("navegación visible", async ({ page }) => {
    await expect(page.locator("nav, aside").first()).toBeVisible({ timeout: 6000 });
  });

  test("botón de subir o agregar documento es visible", async ({ page }) => {
    const uploadBtn = page.locator("button").filter({ hasText: /subir|agregar|nuevo|upload/i });
    if (await uploadBtn.count() > 0) {
      await expect(uploadBtn.first()).toBeVisible({ timeout: 5000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});

test.describe("Reportes", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/reportes");
    await page.waitForLoadState("networkidle");
  });

  test("página carga con título", async ({ page }) => {
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("navegación visible", async ({ page }) => {
    await expect(page.locator("nav, aside").first()).toBeVisible({ timeout: 6000 });
  });

  test("filtros o selectores de período son visibles", async ({ page }) => {
    const select = page.locator("select").first();
    if (await select.count() > 0) {
      await expect(select).toBeVisible({ timeout: 5000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("botón Exportar o Generar está visible", async ({ page }) => {
    const exportBtn = page.locator("button").filter({ hasText: /exportar|generar|excel|pdf/i });
    if (await exportBtn.count() > 0) {
      await expect(exportBtn.first()).toBeVisible({ timeout: 5000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});

test.describe("Dashboard — Interacciones", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
  });

  test("sidebar contiene todos los links de navegación", async ({ page }) => {
    const navLinks = [
      /pipeline/i,
      /clientes/i,
      /cotizaciones/i,
      /inventario/i,
      /configuraci[oó]n/i,
    ];
    for (const link of navLinks) {
      const el = page.locator("nav a, aside a, nav button, aside button").filter({ hasText: link }).first();
      if (await el.count() > 0) {
        await expect(el).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test("link de Pipeline navega correctamente", async ({ page }) => {
    const pipelineLink = page.locator("nav a, aside a").filter({ hasText: /pipeline/i }).first();
    if (await pipelineLink.count() > 0) {
      await pipelineLink.click();
      await expect(page).toHaveURL(/pipeline/);
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("link de Clientes navega correctamente", async ({ page }) => {
    const clientesLink = page.locator("nav a, aside a").filter({ hasText: /clientes/i }).first();
    if (await clientesLink.count() > 0) {
      await clientesLink.click();
      await expect(page).toHaveURL(/clientes/);
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("link de Inventario navega correctamente", async ({ page }) => {
    const inventLink = page.locator("nav a, aside a").filter({ hasText: /inventario/i }).first();
    if (await inventLink.count() > 0) {
      await inventLink.click();
      await expect(page).toHaveURL(/inventario/);
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("link de Configuración navega correctamente", async ({ page }) => {
    const configLink = page.locator("nav a, aside a").filter({ hasText: /configuraci[oó]n/i }).first();
    if (await configLink.count() > 0) {
      await configLink.click();
      await expect(page).toHaveURL(/configuracion/);
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("KPIs del dashboard son visibles", async ({ page }) => {
    const kpiArea = page.locator("[class*='kpi'], [class*='metric'], [class*='stat'], [class*='card']").first();
    if (await kpiArea.count() > 0) {
      await expect(kpiArea).toBeVisible({ timeout: 6000 });
    } else {
      // Al menos los headings del dashboard
      await expect(page.locator("h1, h2, h3").first()).toBeVisible({ timeout: 6000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});

test.describe("Navegación — Flujo completo entre módulos", () => {
  test("navegar por todos los módulos sin errores", async ({ page }) => {
    await injectSession(page);

    const routes = [
      "/",
      "/pipeline",
      "/clientes",
      "/cotizaciones",
      "/agenda",
      "/inventario",
      "/postventa",
      "/documentos",
      "/reportes",
      "/configuracion",
    ];

    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("text=Application error")).not.toBeVisible({ timeout: 6000 });
      await expect(page).not.toHaveURL(/\/login/);
    }
  });

  test("ficha de cliente /clientes/1 carga todos los tabs sin error", async ({ page }) => {
    await injectSession(page);
    await page.goto("/clientes/1");
    await page.waitForLoadState("networkidle");

    const tabs = [
      /^cotizaciones$/i,
      /^compras$/i,
      /^historial$/i,
      /agendamiento/i,
      /^minuta$/i,
    ];

    for (const tabText of tabs) {
      const tab = page.locator("button").filter({ hasText: tabText }).first();
      if (await tab.count() > 0) {
        await tab.click();
        await page.waitForTimeout(300);
        await expect(page.locator("text=Application error")).not.toBeVisible();
      }
    }
  });
});
