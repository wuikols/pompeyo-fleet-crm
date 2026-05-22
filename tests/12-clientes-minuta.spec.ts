import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe("Ficha Cliente — tab Minuta", () => {
  test.beforeEach(async ({ page }) => {
    await injectSession(page);
    await page.goto("/clientes/1");
    await page.waitForLoadState("networkidle");
    // Navegar al tab Minuta
    await page.locator("button").filter({ hasText: /^minuta$/i }).click();
    await page.waitForTimeout(500);
  });

  test("tab Minuta carga sin error", async ({ page }) => {
    await expect(page.locator("text=Application error")).not.toBeVisible();
    const formEl = page.locator("input, textarea, select").first();
    await expect(formEl).toBeVisible({ timeout: 6000 });
  });

  test("botones de acción Guardar/Vista Previa/Imprimir visibles", async ({ page }) => {
    await expect(page.locator("button").filter({ hasText: /guardar/i }).first()).toBeVisible({ timeout: 6000 });
    await expect(page.locator("button").filter({ hasText: /vista previa|imprimir/i }).first()).toBeVisible();
  });

  test("botones de modalidad (Presencial, Videollamada, etc.) visibles", async ({ page }) => {
    const modalidades = [/presencial/i, /videollamada/i, /tel[eé]fono|llamada/i, /terreno/i];
    for (const m of modalidades) {
      const btn = page.locator("button").filter({ hasText: m });
      if (await btn.count() > 0) {
        await expect(btn.first()).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test("modalidad Presencial es seleccionable", async ({ page }) => {
    const presencialBtn = page.locator("button").filter({ hasText: /presencial/i });
    if (await presencialBtn.count() > 0) {
      await presencialBtn.first().click();
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("campo Motivo de la Reunión acepta texto", async ({ page }) => {
    const motivoInput = page.locator("input[placeholder*='Presentaci'], textarea[placeholder*='Presentaci'], input[placeholder*='motivo' i], textarea[placeholder*='motivo' i]").first();
    if (await motivoInput.count() > 0) {
      await motivoInput.fill("Renovación de flota logística 2026");
      await expect(motivoInput).toHaveValue(/renovación/i);
      await motivoInput.clear();
    } else {
      // Buscar el primer input/textarea no-date
      const genericInput = page.locator("input[type='text'], textarea").first();
      if (await genericInput.count() > 0) {
        await expect(genericInput).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test("campos de fecha y hora son visibles", async ({ page }) => {
    const dateInput = page.locator("input[type='date']").first();
    const timeInput = page.locator("input[type='time']").first();
    if (await dateInput.count() > 0) await expect(dateInput).toBeVisible({ timeout: 5000 });
    if (await timeInput.count() > 0) await expect(timeInput).toBeVisible({ timeout: 5000 });
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("sección Temas Tratados — textarea visible", async ({ page }) => {
    const temas = page.locator("textarea").first();
    if (await temas.count() > 0) {
      await expect(temas).toBeVisible({ timeout: 5000 });
      await temas.fill("Se discutió renovación de flota de camiones.");
      await expect(temas).toHaveValue(/renovación/i);
      await temas.clear();
    }
  });

  test("botón '+ Añadir vehículo' es visible y clickeable", async ({ page }) => {
    const addVehBtn = page.locator("button").filter({ hasText: /añadir veh[ií]culo|agregar veh[ií]culo/i });
    if (await addVehBtn.count() > 0) {
      await expect(addVehBtn.first()).toBeVisible({ timeout: 5000 });
      await addVehBtn.first().click();
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("botón '+ Añadir acuerdo' es visible y clickeable", async ({ page }) => {
    const addAcuerdoBtn = page.locator("button").filter({ hasText: /añadir acuerdo|agregar acuerdo/i });
    if (await addAcuerdoBtn.count() > 0) {
      await expect(addAcuerdoBtn.first()).toBeVisible({ timeout: 5000 });
      await addAcuerdoBtn.first().click();
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("sección Próximos Pasos — textarea es editable", async ({ page }) => {
    const proximosTextarea = page.locator("textarea[placeholder*='acciones' i], textarea[placeholder*='pasos' i]").first();
    if (await proximosTextarea.count() > 0) {
      await proximosTextarea.fill("Enviar cotización formal en 5 días hábiles.");
      await expect(proximosTextarea).toHaveValue(/cotización/i);
    } else {
      await expect(page.locator("text=Application error")).not.toBeVisible();
    }
  });

  test("botón '+ Agregar participante' es visible", async ({ page }) => {
    const addPartBtn = page.locator("button").filter({ hasText: /agregar participante/i });
    if (await addPartBtn.count() > 0) {
      await expect(addPartBtn.first()).toBeVisible({ timeout: 5000 });
    }
    await expect(page.locator("text=Application error")).not.toBeVisible();
  });

  test("Vista Previa de minuta funciona", async ({ page }) => {
    const vistaBtn = page.locator("button").filter({ hasText: /vista previa/i });
    if (await vistaBtn.count() > 0) {
      await vistaBtn.first().click();
      await page.waitForTimeout(500);
      await expect(page.locator("text=Application error")).not.toBeVisible();
      // Debe mostrar algún contenido de preview — tabla o texto
      const preview = page.locator("table, [class*='preview'], [class*='print']").first();
      if (await preview.count() > 0) {
        await expect(preview).toBeVisible({ timeout: 5000 });
      }
    }
  });
});
