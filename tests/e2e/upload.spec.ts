import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

const FIX = path.join(process.cwd(), "tests", "fixtures");

async function register(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Upload Tester");
  await page.getByLabel("Email").fill(`up-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("upload & parse", () => {
  test("drag-drop UI uploads a DOCX, parses it, and the original stays downloadable", async ({ page }) => {
    await register(page);
    await page.goto("/resumes");
    await expect(page.getByText("Upload your CV or Resume")).toBeVisible();
    await page.getByLabel("Upload your CV or resume").setInputFiles(path.join(FIX, "sample.docx"));
    await expect(page).toHaveURL(/\/resumes\/[a-z0-9]+$/, { timeout: 60_000 });

    const id = page.url().split("/").pop()!;
    const r = await (await page.request.get(`/api/resumes/${id}`)).json();
    expect(r.data.resume.title).toBe("sample");
    expect(r.data.resume.content.header.name).toBe("Ravi Kumar");
    expect(r.data.resume.content.sections.map((s: { type: string }) => s.type)).toEqual(["summary", "experience", "skills"]);
    expect(r.data.data.sections.find((s: { key: string }) => s.key === "experiences").items[0].bullets[0]).toContain("billing dashboard");

    // Original file preserved and downloadable by owner only
    const file = await page.request.get(`/api/uploads/${r.data.resume.sourceFileId}/file`);
    expect(file.status()).toBe(200);
    expect(file.headers()["content-disposition"]).toContain("sample.docx");
    const ctx = await page.context().browser()!.newContext();
    const other = await ctx.newPage();
    await register(other);
    expect((await other.request.get(`/api/uploads/${r.data.resume.sourceFileId}/file`)).status()).toBe(404);
    await ctx.close();

    // "Original" version exists
    const versions = await (await page.request.get(`/api/resumes/${id}/versions`)).json();
    expect(versions.data[0].label).toMatch(/Original/);

    // PDF renders from the parsed content
    const pdf = await page.request.get(`/api/resumes/${id}/pdf`);
    expect(pdf.status()).toBe(200);
    expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  });

  test("API rejects unsupported, oversized and fake files with friendly messages", async ({ page }) => {
    await register(page);
    const post = (name: string, mimeType: string, buffer: Buffer) => page.request.post("/api/uploads", { multipart: { file: { name, mimeType, buffer } } });
    let res = await post("notes.txt", "text/plain", Buffer.from("hello"));
    expect(res.status()).toBe(400);
    expect((await res.json()).error.message).toMatch(/Unsupported file type/);
    res = await post("fake.pdf", "application/pdf", Buffer.from("this is not a pdf"));
    expect((await res.json()).error.message).toMatch(/Unsupported file type/);
    res = await post("big.pdf", "application/pdf", Buffer.concat([Buffer.from("%PDF-1.4"), Buffer.alloc(11 * 1024 * 1024)]));
    expect(res.status()).toBe(400);
    expect((await res.json()).error.message).toMatch(/too large/);
    // Real PDF works via API too
    res = await post("cv.pdf", "application/pdf", readFileSync(path.join(FIX, "sample.pdf")));
    const body = await res.json();
    expect(body.error, JSON.stringify(body.error)).toBeNull();
    expect(res.status()).toBe(201);
    expect(body.data.sections).toBeGreaterThanOrEqual(3);
  });
});
