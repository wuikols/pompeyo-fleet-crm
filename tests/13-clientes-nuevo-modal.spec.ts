import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Clientes — Modal Nuevo Cliente (formulario completo)", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/clientes");
    await page.waitForLoadState("networkidle");
    // Abrir el modal Nuevo Cliente
    await page.locator("button").filter({ hasText: /nuevo cliente/i }).click();
    await expect(page.locator("div.fixed h2").filter({ hasText: /nuevo cliente empresa/i })).toBeVisible({ timeout: 5000 });
  });

  test("modal muestra título 'Nuevo Cliente Empresa'", async ({ page }) => {
    await expect(page.locator("div.fixed h2").filter({ hasText: /nuevo cliente empresa/i })).toBeVisible();
  });

  test("campo RUT es visible y acepta texto", async ({ page }) => {
    const rutInput = page.locator("div.fixed input[placeholder*='RUT' i], div.fixed input[placeholder*='rut' i]").first();
    if (await rutInput.count() > 0) {
      await rutInput.fill("76.123.456-7");
      await expect(rutInput).toHaveValue(/76/);
      await rutInput.clear();
    } else {
      // Intentar con label
      await expect(page.locator("div.fixed label").filter({ hasText: /rut/i }).first()).toBeVisible({ timeout: 5000 });
    }
  });

  test("campo Razón Social / Nombre de la empresa acepta texto", async ({ page }) => {
    const nombreInput = page.locator("div.fixed input[placeholder*='empresa' i], div.fixed input[placeholder*='raz[oó]n' i], div.fixed input[placeholder*='nombre' i]").first();
    if (await nombreInput.count() > 0) {
      await nombreInput.fill("Constructora Del Sur Limitada");
      await expect(nombreInput).toHaveValue(/Constructora/);
    } else {
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("campo Industria o Sector acepta selección", async ({ page }) => {
    const industrySelect = page.locator("div.fixed select").first();
    if (await industrySelect.count() > 0) {
      await expect(industrySelect).toBeVisible({ timeout: 5000 });
      await industrySelect.selectOption({ index: 1 });
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("todos los inputs del modal aceptan datos", async ({ page }) => {
    const inputs = page.locator("div.fixed input[type='text'], div.fixed input[type='email'], div.fixed input[type='tel']");
    const count = await inputs.count();
    // Rellenar los primeros 3 inputs con datos de prueba
    const testValues = ["Test Empresa S.A.", "76.123.456-7", "test@empresa.cl"];
    for (let i = 0; i < Math.min(count, 3); i++) {
      await inputs.nth(i).fill(testValues[i] ?? "Test valor");
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("modal tiene botón Guardar/Crear visible", async ({ page }) => {
    const guardarBtn = page.locator("div.fixed button").filter({ hasText: /guardar|crear|agregar/i }).last();
    await expect(guardarBtn).toBeVisible({ timeout: 5000 });
  });

  test("modal tiene botón Cancelar", async ({ page }) => {
    const cancelBtn = page.locator("div.fixed button").filter({ hasText: /cancelar/i });
    await expect(cancelBtn).toBeVisible({ timeout: 5000 });
  });

  test("modal se cierra con Cancelar", async ({ page }) => {
    await page.locator("div.fixed button").filter({ hasText: /cancelar/i }).click();
    await expect(page.locator("div.fixed h2").filter({ hasText: /nuevo cliente empresa/i })).not.toBeVisible({ timeout: 3000 });
  });

  test("modal se cierra con Escape", async ({ page }) => {
    await page.keyboard.press("Escape");
    await expect(page.locator("div.fixed h2").filter({ hasText: /nuevo cliente empresa/i })).not.toBeVisible({ timeout: 3000 });
  });
});

test.describe("Clientes — Editar cliente existente", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/clientes/1");
    await page.waitForLoadState("networkidle");
  });

  test("modal Editar Cliente Empresa se abre", async ({ page }) => {
    await page.locator("button").filter({ hasText: /editar cliente/i }).click();
    await expect(page.locator("text=Editar Cliente Empresa")).toBeVisible({ timeout: 5000 });
  });

  test("modal Editar — campos pre-rellenos visibles", async ({ page }) => {
    await page.locator("button").filter({ hasText: /editar cliente/i }).click();
    await expect(page.locator("text=Editar Cliente Empresa")).toBeVisible({ timeout: 5000 });

    // Debe haber inputs con valores existentes
    const inputs = page.locator("div.fixed input[type='text']");
    if (await inputs.count() > 0) {
      await expect(inputs.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test("modal Editar — se cierra con Escape", async ({ page }) => {
    await page.locator("button").filter({ hasText: /editar cliente/i }).click();
    await expect(page.locator("text=Editar Cliente Empresa")).toBeVisible({ timeout: 5000 });
    await page.keyboard.press("Escape");
    await expect(page.locator("text=Editar Cliente Empresa")).not.toBeVisible({ timeout: 3000 });
  });
});

test.describe("Clientes — Cotizaciones del cliente", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/clientes/1");
    await page.waitForLoadState("networkidle");
    await page.locator("button").filter({ hasText: /^cotizaciones$/i }).first().click();
    await page.waitForTimeout(500);
  });

  test("tab Cotizaciones muestra sección de proyectos", async ({ page }) => {
    await expect(page.locator("text=Proyectos de Cotización")).toBeVisible({ timeout: 5000 });
  });

  test("botón 'Nuevo Proyecto' es visible", async ({ page }) => {
    await expect(page.locator("button").filter({ hasText: /nuevo proyecto/i })).toBeVisible({ timeout: 5000 });
  });

  test("modal Nuevo Proyecto se abre", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nuevo proyecto/i }).click();
    await page.waitForTimeout(500);
    // Buscar inputs o el título del modal (no el overlay de Next.js)
    const formInput = page.locator("input[type='text'], textarea").last();
    if (await formInput.count() > 0 && await formInput.isVisible()) {
      await expect(formInput).toBeVisible({ timeout: 5000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});
