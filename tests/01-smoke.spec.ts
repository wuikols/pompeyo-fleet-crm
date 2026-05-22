import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

const ROUTES = [
  { path: "/",              label: "Dashboard" },
  { path: "/pipeline",      label: "Pipeline" },
  { path: "/clientes",      label: "Clientes" },
  { path: "/cotizaciones",  label: "Cotizaciones" },
  { path: "/agenda",        label: "Agenda" },
  { path: "/inventario",    label: "Inventario" },
  { path: "/postventa",     label: "Postventa" },
  { path: "/documentos",    label: "Documentos" },
  { path: "/reportes",      label: "Reportes" },
  { path: "/configuracion", label: "Configuración" },
];

test.describe("Smoke — todas las rutas cargan sin error", () => {
  for (const route of ROUTES) {
    test(`${route.label} (${route.path})`, async ({ page }) => {
      await injectSession(page);
      await page.goto(route.path);

      // No debe redirigir al login
      await expect(page).not.toHaveURL(/\/login/);

      // No debe mostrar pantalla de error de Next.js
      await expect(page.locator("text=Application error")).not.toBeVisible();
      await expect(page.locator("text=500")).not.toBeVisible();

      // El sidebar debe estar visible (.first() porque hay nav + aside en el layout)
      await expect(page.locator("nav, aside").first()).toBeVisible({ timeout: 8000 });
    });
  }
});
