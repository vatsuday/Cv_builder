import { test, expect, type Page } from "@playwright/test";

const password = "Passw0rd123";

async function register(page: Page) {
  const email = `profile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Asha Verma");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("master profile", () => {
  test("edits basics with autosave, adds/edits/deletes an experience, toggles visibility, and updates the score", async ({ page }) => {
    await register(page);
    await page.goto("/profile");

    // Basics autosave
    await page.getByLabel("Headline").fill("Backend Developer · Java, Spring Boot");
    await expect(page.getByRole("status").getByText("Saved", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Headline")).toHaveValue("Backend Developer · Java, Spring Boot");
    // Regression: a partial API update must not wipe other fields
    await page.request.patch("/api/profile", { data: { city: "Pune" } });
    const me = await (await page.request.get("/api/profile")).json();
    expect(me.data.basics.firstName).toBe("Asha");
    expect(me.data.basics.headline).toBe("Backend Developer · Java, Spring Boot");

    // Add experience with a measurable highlight
    const exp = page.locator("#experiences");
    await exp.getByRole("button", { name: "Add" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Job title").fill("Software Engineer");
    await dialog.getByLabel("Company").fill("Acme Corp");
    await dialog.getByLabel("Start").fill("2023-06");
    await dialog.getByLabel("I currently work here").check();
    await dialog.getByLabel("Key achievements").fill("Reduced API latency by 35%");
    await dialog.getByLabel("Key achievements").press("Enter");
    await dialog.getByRole("button", { name: "Add experience" }).click();
    await expect(dialog).toBeHidden();
    await expect(exp.getByText("Software Engineer")).toBeVisible();
    await expect(exp.getByText(/Present/)).toBeVisible();

    // Validation: end before start is rejected
    await exp.getByRole("button", { name: "Edit Software Engineer" }).click();
    const edit = page.getByRole("dialog");
    await edit.getByLabel("I currently work here").uncheck();
    await edit.getByLabel("End").fill("2022-01");
    await edit.getByRole("button", { name: "Save changes" }).click();
    await expect(edit.getByText("End date must be after start date")).toBeVisible();
    await edit.getByLabel("End").fill("2024-01");
    await edit.getByRole("button", { name: "Save changes" }).click();
    await expect(edit).toBeHidden();

    // Toggle visibility off -> "Hidden" badge, and score reflects it
    const scoreBefore = await page.getByTestId("profile-score").textContent();
    await exp.getByLabel("Include Software Engineer").uncheck();
    await expect(exp.getByText("Hidden")).toBeVisible();
    await expect(page.getByTestId("profile-score")).not.toHaveText(scoreBefore ?? "");
    await exp.getByLabel("Include Software Engineer").check();
    await expect(exp.getByText("Hidden")).toBeHidden();

    // Persisted after reload
    await page.reload();
    await expect(page.locator("#experiences").getByText("Acme Corp")).toBeVisible();

    // Delete with confirmation
    await page.locator("#experiences").getByRole("button", { name: "Delete Software Engineer" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.locator("#experiences").getByText("Nothing here yet")).toBeVisible();
  });

  test("API rejects access to another user's items", async ({ page, request }) => {
    await register(page);
    // Create a skill as user A
    const created = await page.request.post("/api/profile/skills", { data: { name: "Java", category: "technical", level: "advanced" } });
    expect(created.status()).toBe(201);
    const { data } = await created.json();
    // Unauthenticated context gets 401
    const anon = await request.get(`/api/profile/skills`);
    expect(anon.status()).toBe(401);
    // Register user B in a fresh context and try to modify A's skill
    const ctx = await page.context().browser()!.newContext();
    const b = await ctx.newPage();
    await register(b);
    const res = await b.request.patch(`/api/profile/skills/${data.id}`, { data: { name: "Hacked" } });
    expect(res.status()).toBe(404);
    const del = await b.request.delete(`/api/profile/skills/${data.id}`);
    expect(del.status()).toBe(404);
    await ctx.close();
  });

  test("profile page has no horizontal overflow on mobile", async ({ page }) => {
    await register(page);
    await page.goto("/profile");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
  });
});
