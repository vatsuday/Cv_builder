import { test, expect, type Page } from "@playwright/test";

async function register(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Omar Sheikh");
  await page.getByLabel("Email").fill(`apps-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("applications tracker", () => {
  test("add, change status, stats update, edit, filter, delete, isolation", async ({ page }) => {
    await register(page);
    const resume = await (await page.request.post("/api/resumes", { data: { title: "Main Resume" } })).json();
    await page.goto("/applications");
    await expect(page.getByText("No applications yet")).toBeVisible();

    await page.getByRole("button", { name: "Add your first application" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Add application" }).click();
    await expect(dialog.getByText("Company is required")).toBeVisible();
    await dialog.getByLabel("Company").fill("Acme");
    await dialog.getByLabel("Role").fill("Backend Developer");
    await dialog.getByLabel("Status").selectOption("applied");
    await dialog.getByLabel("Resume used").selectOption(resume.data.id);
    await dialog.getByLabel("Notes").fill("Referred by a friend");
    await dialog.getByRole("button", { name: "Add application" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Backend Developer")).toBeVisible();
    await expect(page.getByText(/Resume: Main Resume/)).toBeVisible();
    await expect(page.getByTestId("stat-this-month")).toHaveText("1");
    await expect(page.getByTestId("stat-active")).toHaveText("1");

    // Quick status change → interview rate updates
    await page.getByLabel("Status for Backend Developer at Acme").selectOption("interview");
    await expect(page.getByTestId("stat-interview-rate")).toHaveText("100%");
    await page.reload();
    await expect(page.getByLabel("Status for Backend Developer at Acme")).toHaveValue("interview");

    // Edit
    await page.getByRole("button", { name: "Edit Backend Developer at Acme" }).click();
    await page.getByRole("dialog").getByLabel("Company").fill("Acme Corp");
    await page.getByRole("dialog").getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/Acme Corp/)).toBeVisible();

    // Second one, filter
    await page.request.post("/api/applications", { data: { company: "Globex", role: "Data Analyst", status: "rejected" } });
    await page.reload();
    await page.getByRole("button", { name: /^Rejected/ }).click();
    await expect(page.getByText("Data Analyst")).toBeVisible();
    await expect(page.getByText("Backend Developer")).toBeHidden();
    await expect(page.getByTestId("stat-response-rate")).toHaveText("100%");

    // Another user cannot modify
    const list = await (await page.request.get("/api/applications")).json();
    const ctx = await page.context().browser()!.newContext();
    const other = await ctx.newPage();
    await register(other);
    expect((await other.request.patch(`/api/applications/${list.data.items[0].id}`, { data: { status: "offer" } })).status()).toBe(404);
    // …and cannot link someone else's resume
    expect((await other.request.post("/api/applications", { data: { company: "X", role: "Y", resumeId: resume.data.id } })).status()).toBe(404);
    await ctx.close();

    // Delete
    await page.getByRole("button", { name: /^All/ }).click();
    await page.getByRole("button", { name: "Delete Data Analyst at Globex" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Data Analyst")).toBeHidden();
  });
});
