import { test, expect, type Page } from "@playwright/test";

async function register(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Tara Iyer");
  await page.getByLabel("Email").fill(`career-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("career growth", () => {
  test("skill gaps and interview practice with honest evaluation", async ({ page }) => {
    await register(page);
    for (const name of ["Java", "Spring Boot", "SQL"]) await page.request.post("/api/profile/skills", { data: { name } });
    await page.request.post("/api/profile/projects", { data: { name: "Inventory API", technologies: ["PostgreSQL"] } });
    await page.goto("/career");

    await page.getByRole("button", { name: "Analyze gaps" }).click();
    await expect(page.getByTestId("gap-coverage")).toBeVisible();
    expect(Number((await page.getByTestId("gap-coverage").textContent())!.replace("%", ""))).toBeGreaterThan(0);
    await expect(page.locator("li", { hasText: "REST" }).first()).toBeVisible();
    await expect(page.getByText("Learning roadmap")).toBeVisible();

    await page.getByRole("tab", { name: "Interview prep" }).click();
    await page.getByRole("button", { name: "Generate questions" }).click();
    await expect(page.getByText("Your projects & experience")).toBeVisible();
    await page.getByRole("button", { name: /Tell me about "Inventory API"/ }).click();
    await page.getByLabel("Your answer").fill("I did stuff.");
    await page.getByRole("button", { name: "Evaluate my answer" }).click();
    const result = page.getByTestId("eval-result");
    await expect(result).toBeVisible();
    await expect(result).toContainText(/Don't invent one/);
  });
});
