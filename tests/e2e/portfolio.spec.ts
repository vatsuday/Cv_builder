import { test, expect, type Page } from "@playwright/test";

async function register(page: Page, name = "Divya Menon") {
  await page.goto("/register");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email").fill(`pf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("portfolio", () => {
  test("draft is owner-only, publish makes it public, privacy toggles, unpublish hides it", async ({ page, browser }) => {
    await register(page);
    await page.request.patch("/api/profile", { data: { headline: "Frontend Developer", summary: "I build accessible interfaces.", email: "divya@example.com" } });
    await page.request.post("/api/profile/skills", { data: { name: "React" } });
    await page.goto("/portfolio");
    await expect(page.getByText("Draft — only you can see it")).toBeVisible();

    const slug = await page.getByLabel("Public URL").inputValue();
    expect(slug).toMatch(/^divya-menon/);

    // Owner preview works, anonymous gets 404
    await page.goto(`/p/${slug}`);
    await expect(page.getByText(/Preview — this portfolio is not published/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Divya Menon" })).toBeVisible();
    const anon = await (await browser.newContext()).newPage();
    await anon.goto(`/p/${slug}`);
    await expect(anon.getByText("Page not found")).toBeVisible();

    // Publish
    await page.goto("/portfolio");
    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByText("Live", { exact: true })).toBeVisible();
    await anon.goto(`/p/${slug}`);
    await expect(anon.getByRole("heading", { name: "Divya Menon" })).toBeVisible();
    await expect(anon.getByText("React")).toBeVisible();
    await expect(anon.getByText("divya@example.com")).toBeHidden(); // email private by default

    // Privacy toggle + template change persist and reflect publicly
    await page.getByLabel("Show my email publicly").check();
    await page.getByRole("radio", { name: /^Developer/ }).check();
    await expect(page.getByRole("status").getByText("Saved", { exact: true })).toBeVisible();
    await anon.reload();
    await expect(anon.getByText("divya@example.com")).toBeVisible();

    // Slug conflict with a reserved word and a bad format
    await page.getByLabel("Public URL").fill("admin");
    await page.getByLabel("Public URL").press("Enter");
    await expect(page.getByText(/reserved/)).toBeVisible();

    // Unpublish
    await page.getByRole("button", { name: "Unpublish" }).click();
    await expect(page.getByText("Draft — only you can see it")).toBeVisible();
    await anon.goto(`/p/${slug}`);
    await expect(anon.getByText("Page not found")).toBeVisible();

    // Mobile-safe public page: no horizontal overflow
    await anon.setViewportSize({ width: 375, height: 700 });
    await page.request.post("/api/portfolio/publish", { data: { published: true } });
    await anon.goto(`/p/${slug}`);
    expect(await anon.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
    await anon.context().close();
  });
});
