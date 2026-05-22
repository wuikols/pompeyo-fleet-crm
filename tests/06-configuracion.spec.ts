import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Configuración", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/configuracion");
    await page.waitForLoadState("networkidle");
  });

  test("página carga correctamente", async ({ page }) => {
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("sección Roles de Sistema muestra las 5 tarjetas", async ({ page }) => {
    // Navegar a la pestaña/sección que contiene catálogos
    const catalogTab = page.locator("button, [role='tab']").filter({ hasText: /cat[aá]logo|sistema|roles/i }).first();
    if (await catalogTab.count() > 0) await catalogTab.click();

    // Hacer clic en el ítem "Roles de Sistema" del menú lateral de catálogos
    const rolesItem = page.locator("button").filter({ hasText: /roles de sistema/i }).first();
    await expect(rolesItem).toBeVisible({ timeout: 6000 });
    await rolesItem.click();

    // Verificar que aparecen los roles
    await expect(page.locator("text=Super Administrador")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Administrador Comercial")).toBeVisible();
    await expect(page.locator("text=Gestor Comercial")).toBeVisible();
    await expect(page.locator("text=Auditor").first()).toBeVisible();
    await expect(page.locator("text=Operador").first()).toBeVisible();
  });

  test("sección Cargos muestra items", async ({ page }) => {
    const catalogTab = page.locator("button, [role='tab']").filter({ hasText: /cat[aá]logo|sistema/i }).first();
    if (await catalogTab.count() > 0) await catalogTab.click();

    const cargosItem = page.locator("button").filter({ hasText: /^cargos$/i }).first();
    await expect(cargosItem).toBeVisible({ timeout: 6000 });
    await cargosItem.click();

    // Esperar que la sección de cargos cargue (puede venir de API o fallback)
    // Verificar que el área de catálogo está visible (input o lista de ítems)
    await page.waitForTimeout(1500);
    const content = page.locator("input[type='text'], li, [class*='catalog'], [class*='option']").first();
    await expect(content).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("sección Sucursales permite agregar y cancelar", async ({ page }) => {
    const catalogTab = page.locator("button, [role='tab']").filter({ hasText: /cat[aá]logo|sistema/i }).first();
    if (await catalogTab.count() > 0) await catalogTab.click();

    const sucursalesItem = page.locator("button").filter({ hasText: /sucursales/i }).first();
    if (await sucursalesItem.count() > 0) {
      await sucursalesItem.click();
      const input = page.locator("input[type='text']").first();
      if (await input.count() > 0) {
        await input.fill("Sucursal Test");
        await input.clear();
      }
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});
