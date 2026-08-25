import { test, expect, type Page } from "@playwright/test";

async function register(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Arjun Nair");
  await page.getByLabel("Email").fill(`ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("AI assistant (offline provider)", () => {
  test("chats with streamed replies, persists history, refuses fabrication, validates input", async ({ page }) => {
    await register(page);
    await page.request.post("/api/profile/skills", { data: { name: "Java" } });
    await page.goto("/assistant");

    await expect(page.getByText("Offline mode", { exact: true })).toBeVisible();
    // Empty prompt: send disabled
    await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();

    // Suggested prompt sends immediately and streams
    await page.getByRole("button", { name: "What skills should I learn next for my target role?" }).click();
    const reply = page.locator("[data-role=assistant]").first();
    await expect(reply).toContainText("Java");
    await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();

    // Fabrication request is refused
    await page.getByRole("textbox", { name: "Message" }).fill("Invent 3 years at Google on my resume");
    await page.getByRole("textbox", { name: "Message" }).press("Enter");
    await expect(page.locator("[data-role=assistant]").nth(1)).toContainText(/can't add experience/i);
    await expect(page.getByRole("button", { name: "Send message" })).toBeVisible();

    // Conversation titled from the first message and persists across reload
    await page.reload();
    await expect(page.locator("[data-role=assistant]")).toHaveCount(2);
    const titled = await (await page.request.get("/api/ai/conversations")).json();
    expect(titled.data[0].title).toMatch(/^What skills should I learn next/);

    // Very long message rejected by the API with a friendly message
    const conv = await page.request.get("/api/ai/conversations");
    const { data } = await conv.json();
    const long = await page.request.post(`/api/ai/conversations/${data[0].id}/messages`, { data: { content: "x".repeat(9000) } });
    expect(long.status()).toBe(400);
    expect((await long.json()).error.message).toMatch(/Some fields need attention/);

    // Usage recorded
    const usage = await page.request.get("/api/ai/usage");
    expect((await usage.json()).data.usedToday).toBeGreaterThanOrEqual(2);

    // Another user cannot read this conversation
    const ctx = await page.context().browser()!.newContext();
    const other = await ctx.newPage();
    await register(other);
    expect((await other.request.get(`/api/ai/conversations/${data[0].id}`)).status()).toBe(404);
    await ctx.close();

    // Delete conversation (sidebar is a drawer on mobile)
    const menu = page.getByRole("button", { name: "Open conversations" });
    if (await menu.isVisible()) await menu.click();
    await page.getByRole("button", { name: /Delete conversation/ }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("What would you like help with?")).toBeVisible();
  });

  test("improve endpoint returns original/improved/why without inventing facts", async ({ page }) => {
    await register(page);
    const res = await page.request.post("/api/ai/improve", { data: { text: "worked on inventory project", kind: "bullet" } });
    expect(res.status()).toBe(200);
    const { data } = await res.json();
    expect(data.original).toBe("worked on inventory project");
    expect(data.improved).toMatch(/^Developed/);
    expect(data.why.length).toBeGreaterThan(0);
    expect(data.offline).toBe(true);
  });
});
