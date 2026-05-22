import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Pipeline", () => {
  test("carga y muestra columnas Kanban o listado", async ({ page }) => {
    await injectSession(page);
    await page.goto("/pipeline");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});

test.describe("Agenda", () => {
  test("carga con calendario o listado de tareas", async ({ page }) => {
    await injectSession(page);
    await page.goto("/agenda");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1, h2, [class*='calendar']").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});

test.describe("Inventario", () => {
  test("carga con listado de vehículos", async ({ page }) => {
    await injectSession(page);
    await page.goto("/inventario");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 8000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });
});

test.describe("Postventa", () => {
  test("carga sin error", async ({ page }) => {
    await injectSession(page);
    await page.goto("/postventa");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("text=Application error")).not.toBeVisible();
    await expect(page.locator("nav, aside, h1, h2").first()).toBeVisible({ timeout: 8000 });
  });
});

test.describe("Documentos", () => {
  test("carga sin error", async ({ page }) => {
    await injectSession(page);
    await page.goto("/documentos");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("text=Application error")).not.toBeVisible();
    await expect(page.locator("nav, aside, h1, h2").first()).toBeVisible({ timeout: 8000 });
  });
});

test.describe("Reportes", () => {
  test("carga sin error", async ({ page }) => {
    await injectSession(page);
    await page.goto("/reportes");
    await page.waitForLoadState("networkidle");
    await expect(page.locator("text=Application error")).not.toBeVisible();
    await expect(page.locator("nav, aside, h1, h2").first()).toBeVisible({ timeout: 8000 });
  });
});

test.describe("Login — página pública", () => {
  test("muestra formulario de login sin autenticación", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("input[type='email'], input[type='text']").first()).toBeVisible({ timeout: 6000 });
    await expect(page.locator("input[type='password']")).toBeVisible();
    await expect(page.locator("button[type='submit'], button").filter({ hasText: /ingresar|iniciar|login/i }).first()).toBeVisible();
  });

  test("rechaza credenciales con dominio incorrecto", async ({ page }) => {
    await page.goto("/login");
    await page.locator("input[type='email'], input[type='text']").first().fill("test@gmail.com");
    await page.locator("input[type='password']").fill("cualquiera");
    await page.locator("button[type='submit'], button").filter({ hasText: /ingresar|iniciar|login/i }).first().click();
    await expect(page.locator("text=@pompeyo.cl").or(page.locator("text=dominio")).first()).toBeVisible({ timeout: 5000 });
  });

  test("sin sesión, rutas protegidas redirigen a login", async ({ page }) => {
    // Sin inyectar sesión
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/, { timeout: 8000 });
  });
});

test.describe("Responsividad — mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } }); // iPhone 14

  const MOBILE_ROUTES = ["/", "/clientes", "/cotizaciones", "/configuracion"];

  for (const route of MOBILE_ROUTES) {
    test(`${route} no crashea en mobile`, async ({ page }) => {
      await injectSession(page);
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("text=Application error")).not.toBeVisible();
      await expect(page.locator("body")).toBeVisible();
    });
  }
});
