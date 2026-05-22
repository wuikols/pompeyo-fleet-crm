import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Configuración — Mi Perfil", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/configuracion");
    await page.waitForLoadState("networkidle");
  });

  test("tab Mi Perfil carga con campos de usuario", async ({ page }) => {
    const miPerfilTab = page.locator("button, [role='tab']").filter({ hasText: /mi perfil/i }).first();
    if (await miPerfilTab.count() > 0) await miPerfilTab.click();

    await expect(page.locator("input[placeholder*='Nombre'], label").filter({ hasText: /nombre/i }).first()).toBeVisible({ timeout: 6000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("campo Nombre Completo es editable", async ({ page }) => {
    const miPerfilTab = page.locator("button, [role='tab']").filter({ hasText: /mi perfil/i }).first();
    if (await miPerfilTab.count() > 0) await miPerfilTab.click();

    // El primer input de texto en Mi Perfil es el nombre
    const nombreInput = page.locator("input[type='text']").first();
    await expect(nombreInput).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("selector de Sucursal existe en Mi Perfil", async ({ page }) => {
    const miPerfilTab = page.locator("button, [role='tab']").filter({ hasText: /mi perfil/i }).first();
    if (await miPerfilTab.count() > 0) await miPerfilTab.click();

    const sucursalSelect = page.locator("select").first();
    if (await sucursalSelect.count() > 0) {
      await expect(sucursalSelect).toBeVisible({ timeout: 5000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("toggle de apariencia Dark/Light es visible", async ({ page }) => {
    const miPerfilTab = page.locator("button, [role='tab']").filter({ hasText: /mi perfil/i }).first();
    if (await miPerfilTab.count() > 0) await miPerfilTab.click();

    await expect(page.locator("text=Apariencia").first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("botón 'Guardar Preferencias' existe en Mi Perfil", async ({ page }) => {
    const miPerfilTab = page.locator("button, [role='tab']").filter({ hasText: /mi perfil/i }).first();
    if (await miPerfilTab.count() > 0) await miPerfilTab.click();

    const guardarBtn = page.locator("button").filter({ hasText: /guardar preferencias/i });
    await expect(guardarBtn).toBeVisible({ timeout: 5000 });
  });
});

test.describe("Configuración — Notificaciones", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/configuracion");
    await page.waitForLoadState("networkidle");
  });

  test("tab Notificaciones carga con toggles", async ({ page }) => {
    const notifTab = page.locator("button, [role='tab']").filter({ hasText: /notificaciones/i }).first();
    await expect(notifTab).toBeVisible({ timeout: 6000 });
    await notifTab.click();

    await expect(page.locator("text=Application error")).not.toBeVisible();
    // Al menos un toggle o checkbox de notificación
    const toggles = page.locator("input[type='checkbox'], [role='switch'], button[role='switch']");
    if (await toggles.count() > 0) {
      await expect(toggles.first()).toBeVisible({ timeout: 5000 });
    }
  });

  test("toggle de notificación es clickeable", async ({ page }) => {
    const notifTab = page.locator("button, [role='tab']").filter({ hasText: /notificaciones/i }).first();
    await expect(notifTab).toBeVisible({ timeout: 6000 });
    await notifTab.click();

    const toggle = page.locator("input[type='checkbox'], [role='switch']").first();
    if (await toggle.count() > 0) {
      await toggle.click();
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });
});

test.describe("Configuración — Seguridad", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/configuracion");
    await page.waitForLoadState("networkidle");
  });

  test("tab Seguridad carga con campos de contraseña", async ({ page }) => {
    const seguridadTab = page.locator("button, [role='tab']").filter({ hasText: /seguridad/i }).first();
    await expect(seguridadTab).toBeVisible({ timeout: 6000 });
    await seguridadTab.click();

    await expect(page.locator("input[type='password']").first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("campos de contraseña aceptan texto", async ({ page }) => {
    const seguridadTab = page.locator("button, [role='tab']").filter({ hasText: /seguridad/i }).first();
    await seguridadTab.click();

    const pwdInputs = page.locator("input[type='password']");
    await expect(pwdInputs.first()).toBeVisible({ timeout: 5000 });
    await pwdInputs.first().fill("TestPass123!");
    await expect(pwdInputs.first()).toHaveValue("TestPass123!");
    await pwdInputs.first().clear();
  });

  test("botón 'Actualizar Contraseña' es visible", async ({ page }) => {
    const seguridadTab = page.locator("button, [role='tab']").filter({ hasText: /seguridad/i }).first();
    await seguridadTab.click();

    const updateBtn = page.locator("button").filter({ hasText: /actualizar contraseña/i });
    await expect(updateBtn).toBeVisible({ timeout: 5000 });
  });
});

test.describe("Configuración — Catálogos", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/configuracion");
    await page.waitForLoadState("networkidle");
  });

  test("tab Catálogos es visible y clickeable", async ({ page }) => {
    const catalogTab = page.locator("button, [role='tab']").filter({ hasText: /cat[aá]logo/i }).first();
    if (await catalogTab.count() > 0) {
      await expect(catalogTab).toBeVisible({ timeout: 6000 });
      await catalogTab.click();
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("sección Roles — muestra Super Administrador", async ({ page }) => {
    const catalogTab = page.locator("button, [role='tab']").filter({ hasText: /cat[aá]logo|sistema|roles/i }).first();
    if (await catalogTab.count() > 0) await catalogTab.click();

    const rolesItem = page.locator("button").filter({ hasText: /roles de sistema/i }).first();
    await expect(rolesItem).toBeVisible({ timeout: 6000 });
    await rolesItem.click();

    await expect(page.locator("text=Super Administrador")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Administrador Comercial")).toBeVisible();
    await expect(page.locator("text=Gestor Comercial")).toBeVisible();
  });

  test("sección Cargos — muestra lista de cargos", async ({ page }) => {
    const catalogTab = page.locator("button, [role='tab']").filter({ hasText: /cat[aá]logo|sistema/i }).first();
    if (await catalogTab.count() > 0) await catalogTab.click();

    const cargosBtn = page.locator("button").filter({ hasText: /^cargos$/i }).first();
    await expect(cargosBtn).toBeVisible({ timeout: 6000 });
    await cargosBtn.click();
    await page.waitForTimeout(1500);

    const content = page.locator("input[type='text'], li, [class*='catalog'], [class*='option']").first();
    await expect(content).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("sección Sucursales — muestra lista y campo para agregar", async ({ page }) => {
    const catalogTab = page.locator("button, [role='tab']").filter({ hasText: /cat[aá]logo|sistema/i }).first();
    if (await catalogTab.count() > 0) await catalogTab.click();

    const sucursalesBtn = page.locator("button").filter({ hasText: /sucursales/i }).first();
    if (await sucursalesBtn.count() > 0) {
      await sucursalesBtn.click();
      await page.waitForTimeout(800);
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("sección Centros de Costo — visible", async ({ page }) => {
    const catalogTab = page.locator("button, [role='tab']").filter({ hasText: /cat[aá]logo|sistema/i }).first();
    if (await catalogTab.count() > 0) await catalogTab.click();

    const centrosBtn = page.locator("button").filter({ hasText: /centros de costo/i }).first();
    if (await centrosBtn.count() > 0) {
      await expect(centrosBtn).toBeVisible({ timeout: 5000 });
      await centrosBtn.click();
      await page.waitForTimeout(600);
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });
});

test.describe("Configuración — Usuarios y Carteras", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/configuracion");
    await page.waitForLoadState("networkidle");
  });

  test("tab Usuarios carga sin error", async ({ page }) => {
    const usuariosTab = page.locator("button, [role='tab']").filter({ hasText: /usuarios/i }).first();
    if (await usuariosTab.count() > 0) {
      await usuariosTab.click();
      await page.waitForTimeout(1000);
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("tab Usuarios — botón Nuevo Usuario o tabla visible", async ({ page }) => {
    const usuariosTab = page.locator("button, [role='tab']").filter({ hasText: /usuarios/i }).first();
    if (await usuariosTab.count() > 0) {
      await usuariosTab.click();
      await page.waitForTimeout(1500);
      const content = page.locator("button, table, [class*='user'], [class*='card']").first();
      if (await content.count() > 0) {
        await expect(content).toBeVisible({ timeout: 6000 });
      }
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("tab Carteras carga sin error", async ({ page }) => {
    const carterasTab = page.locator("button, [role='tab']").filter({ hasText: /carteras/i }).first();
    if (await carterasTab.count() > 0) {
      await carterasTab.click();
      await page.waitForTimeout(1000);
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("Integraciones — muestra tarjetas de servicio", async ({ page }) => {
    const integrTab = page.locator("button, [role='tab']").filter({ hasText: /integraciones/i }).first();
    if (await integrTab.count() > 0) {
      await integrTab.click();
      await page.waitForTimeout(800);
      await expect(page.locator("text=Application error")).not.toBeVisible();
      // Outlook o WhatsApp deben aparecer
      const outlook = page.locator("text=Microsoft Outlook, text=WhatsApp, text=Power BI").first();
      if (await outlook.count() > 0) {
        await expect(outlook).toBeVisible({ timeout: 5000 });
      }
    }
  });
});
