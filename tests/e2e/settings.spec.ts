import { test, expect, type Page } from "@playwright/test";

async function register(page: Page, email: string) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Zara Ali");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("settings & privacy", () => {
  test("health endpoint is public", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    expect((await res.json()).status).toBe("ok");
  });

  test("preferences, password change, data export, account deletion", async ({ page }) => {
    const email = `settings-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
    await register(page, email);
    await page.request.post("/api/resumes", { data: { title: "Export Test" } });
    await page.goto("/settings");

    // Preference persists
    await page.getByLabel("Theme").selectOption("dark");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.getByLabel("Theme")).toHaveValue("dark");

    // Wrong current password is rejected inline; correct one works and new password signs in
    await page.getByLabel("Current password").fill("wrong-pass1");
    await page.getByLabel("New password").fill("NewPassw0rd9");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByText("Current password is incorrect")).toBeVisible();
    await page.getByLabel("Current password").fill("Passw0rd123");
    await page.getByLabel("New password").fill("NewPassw0rd9");
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByText("Password changed")).toBeVisible();

    // Export contains the user's own data
    const exp = await page.request.get("/api/settings/export");
    expect(exp.status()).toBe(200);
    expect(exp.headers()["content-disposition"]).toContain("careeros-export-");
    const json = await exp.json();
    expect(json.user.email).toBe(email);
    expect(json.resumes.map((r: { title: string }) => r.title)).toContain("Export Test");

    // Delete account requires password + DELETE, then everything is gone
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.getByLabel("Password", { exact: true }).fill("NewPassw0rd9");
    await page.getByLabel('Type "DELETE" to confirm').fill("nope");
    await page.getByRole("button", { name: "Permanently delete" }).click();
    await expect(page.getByText("Type DELETE to confirm")).toBeVisible();
    await page.getByLabel('Type "DELETE" to confirm').fill("DELETE");
    await page.getByRole("button", { name: "Permanently delete" }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("NewPassw0rd9");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("Incorrect email or password");
  });
});
