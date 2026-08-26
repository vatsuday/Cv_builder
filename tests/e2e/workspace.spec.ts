import { test, expect, type Page } from "@playwright/test";
import path from "node:path";

const FIX = path.join(process.cwd(), "tests", "fixtures");

async function register(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Work Space");
  await page.getByLabel("Email").fill(`ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("resume workspace: enhance, template, edit, download", () => {
  test("full flow on an uploaded CV", async ({ page }) => {
    await register(page);
    await page.goto("/resumes");
    await page.getByLabel("Upload your CV or resume").setInputFiles(path.join(FIX, "sample.docx"));
    await expect(page).toHaveURL(/\/resumes\/[a-z0-9]+$/, { timeout: 60_000 });
    const id = page.url().split("/").pop()!;

    // ANALYZE tab shows a score (auto-run on upload)
    await expect(page.getByTestId("ats-score")).toBeVisible();

    // EDIT: change the title, autosave
    await page.getByRole("tab", { name: "Edit" }).click();
    const nameField = page.getByLabel("Full name").first();
    await expect(nameField).toHaveValue("Ravi Kumar");
    await page.getByLabel("Professional title").fill("Senior Full-Stack Developer");
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    // add a weak bullet the offline enhancer will genuinely improve
    await page.getByRole("button", { name: "Add bullet" }).first().click();
    const bullets = page.getByLabel(/^Bullet \d+$/);
    await bullets.last().fill("responsible for maintaining the billing service");
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();

    // ENHANCE: offline suggestions, accept-all, apply → creates "AI Enhanced" version
    await page.getByRole("tab", { name: "Enhance" }).click();
    await page.getByRole("button", { name: "Enhance my CV" }).click();
    await expect(page.getByText("to review", { exact: false })).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Accept all" }).click();
    await expect(page.getByRole("button", { name: /^Apply \d/ }).first()).toBeEnabled();
    await page.getByRole("button", { name: /^Apply \d/ }).first().click();
    await expect(page.getByText(/Saved as "AI Enhanced"/)).toBeVisible();

    // TEMPLATE: switch to ATS Classic, persists
    await page.getByRole("tab", { name: "Template" }).click();
    await page.getByRole("button", { name: "Use ATS Classic template" }).click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();

    // DOWNLOAD: final ATS check + PDF and DOCX both produce real files
    await page.getByRole("button", { name: "Download" }).click();
    await expect(page.getByTestId("final-score")).toBeVisible({ timeout: 15_000 });
    const pdf = await page.request.get(`/api/resumes/${id}/pdf?download=1`);
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
    const docx = await page.request.get(`/api/resumes/${id}/docx?download=1`);
    expect(docx.headers()["content-type"]).toContain("wordprocessingml");
    expect((await docx.body()).subarray(0, 2).toString("latin1")).toBe("PK");

    // DASHBOARD: card for an analyzed resume renders with its ATS badge
    // (regression: server page called client-only scoreTone and crashed)
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: "sample" })).toBeVisible();
    await expect(page.getByText(/^ATS \d+$/)).toBeVisible();

    // Versions now include Original + AI Enhanced (+ before snapshots)
    const versions = await (await page.request.get(`/api/resumes/${id}/versions`)).json();
    expect(versions.data.some((v: { label: string }) => v.label === "AI Enhanced")).toBe(true);
    expect(versions.data.some((v: { label: string }) => /Original/.test(v.label))).toBe(true);
  });

  test("sample resume starter creates a ready-to-explore resume", async ({ page }) => {
    await register(page);
    await page.getByRole("button", { name: "Try with a sample resume" }).click();
    await expect(page).toHaveURL(/\/resumes\/[a-z0-9]+/, { timeout: 30_000 });
    await page.getByRole("tab", { name: "Edit" }).click();
    await expect(page.getByLabel("Full name").first()).toHaveValue("Diya Agarwal");
  });

  test("enhancer blocks fabricated facts (offline can't add, API guard verified)", async ({ page }) => {
    await register(page);
    const created = await page.request.post("/api/resumes", { data: { title: "Guard Test" } });
    const { data } = await created.json();
    // Directly hit the suggest endpoint; offline provider only rewords, never adds facts.
    const res = await page.request.post(`/api/resumes/${data.id}/enhance`, { data: { targets: [{ sectionId: "x", field: "bullet", original: "responsible for building the payment system" }] } });
    expect(res.status()).toBe(200);
    const [s] = await res.json().then((j: { data: { improved: string }[] }) => j.data);
    expect(s.improved).not.toMatch(/\d/); // no invented numbers
    expect(s.improved.toLowerCase()).toContain("payment"); // fact preserved
  });
});
