import { Page } from "@playwright/test";

const MOCK_SESSION = {
  user: {
    id: "test-admin-001",
    rut: "12.345.678-9",
    name: "Admin Test",
    email: "admin@pompeyo.cl",
    role: "Administrador",
    position: "Gerente Comercial Flotas",
    branch: "Casa Matriz",
    canReassignPortfolios: true,
    canApproveDeletions: true,
    canExportData: true,
    canManageUsers: true,
  },
  loginAt: new Date().toISOString(),
};

export async function injectSession(page: Page) {
  await page.addInitScript((session) => {
    localStorage.setItem("pompeyo_session", JSON.stringify(session));
  }, MOCK_SESSION);
}
