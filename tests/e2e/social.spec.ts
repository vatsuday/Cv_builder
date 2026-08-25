import { test, expect, type Page } from "@playwright/test";

async function register(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Sana Khan");
  await page.getByLabel("Email").fill(`social-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("LinkedIn optimizer", () => {
  test("autosaves, rescores live, offers AI improvement with explicit apply", async ({ page }) => {
    await register(page);
    await page.request.patch("/api/profile", { data: { headline: "Backend Developer", targetRoles: ["Backend Developer"] } });
    for (const name of ["Java", "Spring Boot", "PostgreSQL"]) await page.request.post("/api/profile/skills", { data: { name } });
    await page.goto("/linkedin");

    const before = Number((await page.getByTestId("linkedin-score").textContent())!.split("/")[0]);
    await page.getByRole("textbox", { name: "Headline" }).fill("Backend Developer · Java, Spring Boot, PostgreSQL");
    await expect(page.getByRole("status").getByText("Saved", { exact: true })).toBeVisible();
    const after = Number((await page.getByTestId("linkedin-score").textContent())!.split("/")[0]);
    expect(after).toBeGreaterThan(before);

    // Add profile skills with one click
    await page.getByRole("button", { name: "+ Java" }).click();
    await expect(page.getByText("Java", { exact: true })).toBeVisible();

    // AI improve: shows original/improved/why, applies only on click
    await page.getByRole("textbox", { name: "About" }).fill("worked on backend services for a payments platform");
    await expect(page.getByRole("status").getByText("Saved", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Improve with AI" }).nth(1).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Original")).toBeVisible();
    await expect(dialog.getByText(/^Developed backend services/)).toBeVisible();
    await dialog.getByRole("button", { name: "Reject" }).click();
    await expect(page.getByRole("textbox", { name: "About" })).toHaveValue("worked on backend services for a payments platform");
    await page.getByRole("button", { name: "Improve with AI" }).nth(1).click();
    await page.getByRole("dialog").getByRole("button", { name: "Apply" }).click();
    await expect(page.getByRole("textbox", { name: "About" })).toHaveValue(/^Developed backend services/);

    // Validation surfaced inline
    await page.getByLabel("Custom URL").fill("https://example.com/me");
    await expect(page.getByText("Use the format https://linkedin.com/in/your-name")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("textbox", { name: "Headline" })).toHaveValue("Backend Developer · Java, Spring Boot, PostgreSQL");
  });
});

test.describe("GitHub optimizer (mocked API)", () => {
  test("fetches, scores, shows retrieved data, handles unknown user, and removes", async ({ page }) => {
    await register(page);
    await page.goto("/github");
    await expect(page.getByText("No GitHub profile analyzed yet")).toBeVisible();

    await page.getByLabel("GitHub username").fill("nobody-404");
    await page.getByRole("button", { name: "Analyze" }).click();
    await expect(page.getByText(/was not found/)).toBeVisible();

    await page.getByLabel("GitHub username").fill("mock-user");
    await page.getByRole("button", { name: "Analyze" }).click();
    await expect(page.getByTestId("github-score")).toBeVisible();
    await expect(page.getByText("@mock-user")).toBeVisible();
    await expect(page.getByText("no README")).toBeVisible();
    await expect(page.getByText(/Create a repository named "mock-user\/mock-user"/)).toBeVisible();

    await page.reload();
    await expect(page.getByTestId("github-score")).toBeVisible();
    await page.getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("No GitHub profile analyzed yet")).toBeVisible();
  });
});
