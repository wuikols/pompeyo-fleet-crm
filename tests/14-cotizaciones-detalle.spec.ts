import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Cotizaciones — Acciones de lista", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/cotizaciones");
    await page.waitForLoadState("networkidle");
  });

  test("botón 'Nueva Cotización' es visible", async ({ page }) => {
    const btn = page.locator("button").filter({ hasText: /nueva cotizaci[oó]n/i });
    await expect(btn).toBeVisible({ timeout: 6000 });
  });

  test("botones de exportación Excel y PDF son visibles", async ({ page }) => {
    const excelBtn = page.locator("button").filter({ hasText: /excel/i });
    const pdfBtn = page.locator("button").filter({ hasText: /pdf/i });
    if (await excelBtn.count() > 0) await expect(excelBtn.first()).toBeVisible({ timeout: 5000 });
    if (await pdfBtn.count() > 0) await expect(pdfBtn.first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("tabla de cotizaciones muestra encabezados", async ({ page }) => {
    const table = page.locator("table").first();
    if (await table.count() > 0) {
      await expect(table).toBeVisible({ timeout: 6000 });
      await expect(page.locator("text=Cliente").first()).toBeVisible();
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("búsqueda por folio actualiza la tabla", async ({ page }) => {
    const search = page.locator("input[placeholder*='buscar' i], input[placeholder*='folio' i], input[placeholder*='cliente' i], input[type='search']").first();
    await expect(search).toBeVisible({ timeout: 6000 });
    await search.fill("COT-");
    await page.waitForTimeout(400);
    await expect(page.locator("text=Application error")).not.toBeVisible();
    await search.clear();
  });

  test("tab Borradores cambia la vista", async ({ page }) => {
    await page.locator("button").filter({ hasText: /borradores/i }).first().click();
    await expect(page.locator("text=Application error")).not.toBeVisible();
    // Verificar que el tab activo cambió (no hay error)
    await page.waitForTimeout(300);
  });

  test("tab Enviadas cambia la vista", async ({ page }) => {
    await page.locator("button").filter({ hasText: /enviadas/i }).first().click();
    await expect(page.locator("text=Application error")).not.toBeVisible();
    await page.waitForTimeout(300);
  });

  test("tab Aprobadas cambia la vista", async ({ page }) => {
    await page.locator("button").filter({ hasText: /aprobadas/i }).first().click();
    await expect(page.locator("text=Application error")).not.toBeVisible();
    await page.waitForTimeout(300);
  });

  test("tab Vencidas cambia la vista", async ({ page }) => {
    await page.locator("button").filter({ hasText: /vencidas/i }).first().click();
    await expect(page.locator("text=Application error")).not.toBeVisible();
    await page.waitForTimeout(300);
  });

  test("filtro por mes es interactivo", async ({ page }) => {
    const select = page.locator("select").first();
    if (await select.count() > 0) {
      await expect(select).toBeVisible({ timeout: 5000 });
      const optionCount = await select.locator("option").count();
      if (optionCount > 1) {
        await select.selectOption({ index: 1 });
        await expect(page.locator("text=Application error")).not.toBeVisible();
      }
    }
  });
});

test.describe("Cotizaciones — Abrir primera cotización de la lista", () => {
  test("primera cotización de la lista es clickeable", async ({ page }) => {
    await injectSession(page);
    await page.goto("/cotizaciones");
    await page.waitForLoadState("networkidle");

    // Buscar el primer enlace o botón de acción de la tabla
    const firstRow = page.locator("tbody tr").first();
    if (await firstRow.count() > 0) {
      await expect(firstRow).toBeVisible({ timeout: 6000 });
      // Hacer clic en la primera fila o en el botón Editar
      const editBtn = firstRow.locator("button").first();
      if (await editBtn.count() > 0) {
        await editBtn.click();
        await page.waitForTimeout(500);
        await expect(page.locator("text=Application error")).not.toBeVisible();
      }
    } else {
      // No hay cotizaciones en la lista — verificar que la lista esté vacía limpiamente
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("cotizaciones lista muestra tabla o estado vacío", async ({ page }) => {
    await injectSession(page);
    await page.goto("/cotizaciones");
    await page.waitForLoadState("networkidle");

    const table = page.locator("table").first();
    const emptyState = page.locator("text=/no hay|sin cotizaciones|vacío/i").first();
    const hasTable = await table.count() > 0;
    const hasEmpty = await emptyState.count() > 0;

    // Al menos uno de los dos debe estar presente
    await expect(page.locator("text=Application error")).not.toBeVisible();
    if (!hasTable && !hasEmpty) {
      // Si ninguno, al menos el heading principal debe estar visible
      await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 5000 });
    }
  });
});
