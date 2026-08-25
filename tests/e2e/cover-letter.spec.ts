import { test, expect, type Page } from "@playwright/test";

const JD = "We are hiring a Backend Developer. Required: Java, Spring Boot, PostgreSQL. You will build APIs and collaborate with product teams to ship reliable features every sprint.";

async function register(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Nikhil Rao");
  await page.getByLabel("Email").fill(`cl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("cover letters", () => {
  test("generates from profile facts, edits with autosave, downloads PDF, deletes", async ({ page }) => {
    await register(page);
    await page.request.patch("/api/profile", { data: { headline: "Backend Developer" } });
    for (const name of ["Java", "Spring Boot"]) await page.request.post("/api/profile/skills", { data: { name } });
    await page.goto("/cover-letters");
    await expect(page.getByText("No letters yet")).toBeVisible();

    await page.getByRole("button", { name: "Generate cover letter" }).click();
    await expect(page.getByText("Enter the job title")).toBeVisible();

    await page.getByLabel("Job title").fill("Backend Developer");
    await page.getByLabel("Company").fill("Globex");
    await page.getByLabel("Job description").fill(JD);
    await page.getByRole("radio", { name: /^Short/ }).check({ force: true });
    await page.getByRole("button", { name: "Generate cover letter" }).click();

    const content = page.getByLabel("Letter content");
    await expect(content).toBeVisible();
    await expect(content).toHaveValue(/Backend Developer position at Globex/);
    await expect(content).toHaveValue(/Sincerely,\nNikhil Rao/);
    await expect(content).not.toHaveValue(/PostgreSQL/); // not in profile → not claimed

    // Edit + autosave
    await content.fill("Dear Hiring Manager,\n\nEdited letter body.\n\nSincerely,\nNikhil Rao");
    await expect(page.getByRole("status").getByText("Saved", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Letter content")).toHaveValue(/Edited letter body/);

    // PDF
    const list = await (await page.request.get("/api/cover-letters")).json();
    const pdf = await page.request.get(`/api/cover-letters/${list.data[0].id}/pdf?download=1`);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()["content-type"]).toContain("application/pdf");
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

    // Other user cannot read
    const ctx = await page.context().browser()!.newContext();
    const other = await ctx.newPage();
    await register(other);
    expect((await other.request.get(`/api/cover-letters/${list.data[0].id}`)).status()).toBe(404);
    await ctx.close();

    // Delete
    await page.getByRole("button", { name: "Delete" }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("No letters yet")).toBeVisible();
  });
});
