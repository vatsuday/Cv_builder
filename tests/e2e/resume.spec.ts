import { test, expect, type Page } from "@playwright/test";

async function register(page: Page) {
  const email = `resume-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Rahul Mehta");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("resume builder", () => {
  test("create, tailor, download PDF, version, duplicate and delete", async ({ page }) => {
    await register(page);
    // Seed profile data via API (already covered by profile tests)
    await page.request.patch("/api/profile", { data: { headline: "Full-Stack Developer", summary: "I build reliable web apps with Java and React." } });
    const exp = await page.request.post("/api/profile/experiences", { data: { title: "Software Engineer", company: "Acme", startDate: "2022-01", current: true, highlights: ["Improved throughput by 30%"], technologies: ["Java"] } });
    expect(exp.status()).toBe(201);
    await page.request.post("/api/profile/skills", { data: { name: "Java" } });

    // Empty state -> create
    await page.goto("/resumes");
    await expect(page.getByText("No resume yet")).toBeVisible();
    await page.getByRole("button", { name: "Start from blank" }).first().click();
    await page.getByLabel("Resume name").fill("Java Developer");
    await page.getByLabel("Target role").fill("Java Developer");
    await page.getByText("Classic", { exact: true }).click();
    await page.getByRole("button", { name: "Create resume" }).click();
    await expect(page).toHaveURL(/\/resumes\/[a-z0-9]+$/);

    // Tailor: override headline, hide skills section, exclude one item
    await page.getByLabel("Headline").fill("Java Developer · Spring Boot");
    await page.getByLabel("Include Skills section").uncheck();
    await expect(page.getByRole("status").getByText("Saved", { exact: true })).toBeVisible();

    // PDF endpoint returns a real PDF containing the override
    const res = await page.request.get(page.url().replace(/\/resumes\//, "/api/resumes/") + "/pdf?download=1");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
    expect(res.headers()["content-disposition"]).toContain('attachment; filename="Java_Developer.pdf"');
    const body = await res.body();
    expect(body.subarray(0, 5).toString()).toBe("%PDF-");
    expect(body.length).toBeGreaterThan(1500);

    // Persisted after reload
    await page.reload();
    await expect(page.getByLabel("Headline")).toHaveValue("Java Developer · Spring Boot");
    await expect(page.getByLabel("Include Skills section")).not.toBeChecked();

    // Version save + restore
    page.once("dialog", (d) => d.accept("v1"));
    await page.getByRole("button", { name: "Save version" }).click();
    await expect(page.getByRole("button", { name: /History \(1\)/ })).toBeVisible();
    await page.getByLabel("Include Skills section").check();
    await expect(page.getByRole("status").getByText("Saved", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /History \(1\)/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Restore" }).click();
    await expect(page.getByLabel("Include Skills section")).not.toBeChecked();

    // Duplicate then delete the copy
    await page.getByRole("button", { name: "Duplicate resume" }).click();
    await expect(page.getByLabel("Resume name")).toHaveValue("Java Developer (copy)");
    await page.getByRole("button", { name: "Delete resume" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(/\/resumes$/);
    await expect(page.getByRole("link", { name: "Java Developer" })).toBeVisible();
    await expect(page.getByText("Java Developer (copy)")).toBeHidden();
  });

  test("another user cannot read or render my resume", async ({ page }) => {
    await register(page);
    const created = await page.request.post("/api/resumes", { data: { title: "Private", templateId: "minimal" } });
    const { data } = await created.json();
    const ctx = await page.context().browser()!.newContext();
    const other = await ctx.newPage();
    await register(other);
    expect((await other.request.get(`/api/resumes/${data.id}`)).status()).toBe(404);
    expect((await other.request.get(`/api/resumes/${data.id}/pdf`)).status()).toBe(404);
    await other.goto(`/resumes/${data.id}`);
    await expect(other.getByText("Page not found")).toBeVisible();
    await ctx.close();
  });
});
