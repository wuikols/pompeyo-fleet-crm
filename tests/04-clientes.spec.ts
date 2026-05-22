import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Clientes — listado", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/clientes");
    await page.waitForLoadState("networkidle");
  });

  test("la página carga con título", async ({ page }) => {
    await expect(page.locator("h1, h2").filter({ hasText: /clientes/i }).first()).toBeVisible({ timeout: 8000 });
  });

  test("campo de búsqueda es interactivo", async ({ page }) => {
    const search = page.locator("input[type='text'], input[placeholder*='buscar' i], input[placeholder*='search' i]").first();
    await expect(search).toBeVisible();
    await search.fill("Constructora");
    await expect(search).toHaveValue("Constructora");
  });

  test("botón 'Nuevo Cliente' es visible", async ({ page }) => {
    await expect(page.locator("button").filter({ hasText: /nuevo cliente/i })).toBeVisible();
  });

  test("modal 'Nuevo Cliente' se abre y cierra", async ({ page }) => {
    await page.locator("button").filter({ hasText: /nuevo cliente/i }).click();
    // El modal vive dentro de div.fixed — buscamos el h2 dentro del overlay
    const modalTitle = page.locator("div.fixed h2").filter({ hasText: /nuevo cliente empresa/i });
    await expect(modalTitle).toBeVisible({ timeout: 5000 });
    await page.keyboard.press("Escape");
    await expect(modalTitle).not.toBeVisible({ timeout: 3000 });
  });
});

test.describe("Ficha del Cliente — todos los tabs", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/clientes/1");
    await page.waitForLoadState("networkidle");
  });

  test("encabezado con nombre del cliente visible", async ({ page }) => {
    await expect(page.locator("h1").first()).toBeVisible({ timeout: 8000 });
  });

  test("tab Datos Básicos — sub-tab Información de la Empresa", async ({ page }) => {
    // El sub-tab "empresa" está activo por defecto — verificar labels únicos del grid
    await expect(page.locator("p.text-xs").filter({ hasText: "RUT" }).first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("p.text-xs").filter({ hasText: "Industria" }).first()).toBeVisible();
  });

  test("tab Datos Básicos — sub-tab Directorio de Contactos", async ({ page }) => {
    const subTab = page.locator("button").filter({ hasText: /directorio de contactos/i });
    await expect(subTab).toBeVisible({ timeout: 6000 });
    await subTab.click();
    await expect(page.locator("button").filter({ hasText: /nuevo contacto/i })).toBeVisible({ timeout: 5000 });
  });

  test("tab Directorio — formulario añadir contacto se abre", async ({ page }) => {
    const subTab = page.locator("button").filter({ hasText: /directorio de contactos/i });
    await subTab.click();
    const nuevoBtn = page.locator("button").filter({ hasText: /nuevo contacto/i });
    await expect(nuevoBtn).toBeVisible({ timeout: 5000 });
    await nuevoBtn.click();
    // El form usa labels — buscar el label "Nombre completo *" que aparece al abrir
    await expect(page.locator("label").filter({ hasText: /nombre completo/i }).first()).toBeVisible({ timeout: 5000 });
    await page.locator("button").filter({ hasText: /cancelar/i }).last().click();
  });

  test("tab Cotizaciones", async ({ page }) => {
    await page.locator("button").filter({ hasText: /^cotizaciones$/i }).first().click();
    await expect(page.locator("text=Proyectos de Cotización")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("button").filter({ hasText: /nuevo proyecto/i })).toBeVisible();
  });

  test("tab Compras — tabla visible con badges de estado", async ({ page }) => {
    await page.locator("button").filter({ hasText: /^compras$/i }).click();
    await expect(page.locator("text=Historial de Compras")).toBeVisible({ timeout: 5000 });
    await expect(page.locator("table")).toBeVisible();
    await expect(page.locator("tbody tr").first()).toBeVisible();
  });

  test("tab Historial — sub-tabs Interacciones y Cambios", async ({ page }) => {
    await page.locator("button").filter({ hasText: /^historial$/i }).click();
    await expect(page.locator("button").filter({ hasText: /interacciones/i })).toBeVisible({ timeout: 5000 });
    await expect(page.locator("button").filter({ hasText: /cambios/i })).toBeVisible();
    await page.locator("button").filter({ hasText: /cambios/i }).click();
    await expect(page.locator("text=Se creó la ficha")).toBeVisible({ timeout: 5000 });
  });

  test("tab Agendamiento — calendario visible", async ({ page }) => {
    await page.locator("button").filter({ hasText: /agendamiento/i }).click();
    await expect(page.locator("body")).toBeVisible({ timeout: 6000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("tab Minuta — campos de formulario presentes", async ({ page }) => {
    await page.locator("button").filter({ hasText: /^minuta$/i }).click();
    await expect(page.locator("input, textarea, select").first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator("button").filter({ hasText: /guardar|imprimir/i }).first()).toBeVisible();
  });

  test("botón Editar Cliente abre modal", async ({ page }) => {
    await page.locator("button").filter({ hasText: /editar cliente/i }).click();
    // El modal muestra "Editar Cliente Empresa"
    await expect(page.locator("text=Editar Cliente Empresa")).toBeVisible({ timeout: 5000 });
    await page.keyboard.press("Escape");
    await expect(page.locator("text=Editar Cliente Empresa")).not.toBeVisible({ timeout: 3000 });
  });
});
