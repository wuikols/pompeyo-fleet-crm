import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Sidebar — navegación", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/");
  });

  const NAV_ITEMS = [
    { label: /dashboard/i,      url: "/" },
    { label: /pipeline/i,       url: "/pipeline" },
    { label: /clientes/i,       url: "/clientes" },
    { label: /cotizaciones/i,   url: "/cotizaciones" },
    { label: /inventario/i,     url: "/inventario" },
    { label: /configuraci/i,    url: "/configuracion" },
  ];

  for (const item of NAV_ITEMS) {
    test(`navega a ${item.url}`, async ({ page }) => {
      await injectSession(page);
      await page.goto("/");
      const link = page.locator(`nav a[href="${item.url}"], aside a[href="${item.url}"]`).first();
      await expect(link).toBeVisible({ timeout: 6000 });
      await link.click();
      await expect(page).toHaveURL(item.url, { timeout: 8000 });
      await expect(page.locator("text=Application error")).not.toBeVisible();
    });
  }

  test("el sidebar está visible en desktop", async ({ page }) => {
    await injectSession(page);
    await page.goto("/");
    await expect(page.locator("nav, aside").first()).toBeVisible();
  });
});
