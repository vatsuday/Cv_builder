import { test, expect } from "@playwright/test";

test.describe("password reset", () => {
  test("request link (no enumeration), reset, old link invalid, sign in with new password", async ({ page, request }) => {
    const email = `reset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
    await page.goto("/register");
    await page.getByLabel("Full name").fill("Reset Tester");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("Passw0rd123");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);

    // Unknown email gets the same success response, with no link
    const unknown = await request.post("/api/auth/forgot", { data: { email: "nobody-here@example.com" } });
    expect(unknown.status()).toBe(200);
    expect((await unknown.json()).data.devLink).toBeUndefined();

    await page.goto("/login");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page).toHaveURL(/\/forgot/);
    await expect(page.getByRole("button", { name: "Send reset link" })).toBeEnabled();
    await page.getByLabel("Email").fill(email);
    await expect(page.getByLabel("Email")).toHaveValue(email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText(/a reset link is on its way/)).toBeVisible();
    const link = await page.getByTestId("dev-reset-link").getAttribute("href");
    expect(link).toMatch(/\/reset\?token=/);

    await page.goto(link!);
    await page.getByLabel("New password").fill("short");
    await page.getByRole("button", { name: "Set new password" }).click();
    await expect(page.getByText("Use at least 8 characters")).toBeVisible();
    await page.getByLabel("New password").fill("BrandNew123");
    await page.getByRole("button", { name: "Set new password" }).click();
    await expect(page).toHaveURL(/\/login\?reset=1/);
    await expect(page.getByText("Password updated")).toBeVisible();

    // Token is single-use
    await page.goto(link!);
    await page.getByLabel("New password").fill("Another123");
    await page.getByRole("button", { name: "Set new password" }).click();
    await expect(page.getByText(/invalid or has expired/)).toBeVisible();

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("BrandNew123");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
