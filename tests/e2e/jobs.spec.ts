import { test, expect, type Page } from "@playwright/test";

const JD = `Frontend Developer
Required: strong React and TypeScript skills, plus CSS and HTML. REST API integration is essential.
Nice to have: Next.js, Tailwind CSS, Jest. 1+ years of experience. Bachelor's degree preferred.
You will build accessible, responsive interfaces and collaborate with designers to deliver features.`;

async function register(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Kiran Das");
  await page.getByLabel("Email").fill(`jobs-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`);
  await page.getByLabel("Password").fill("Passw0rd123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe("job matcher", () => {
  test("matches the whole profile, ranks resumes, and lists honest suggestions", async ({ page }) => {
    await register(page);
    await page.request.patch("/api/profile", { data: { headline: "Frontend Developer", summary: "Frontend developer building accessible React apps with TypeScript." } });
    await page.request.post("/api/profile/experiences", { data: { title: "Frontend Developer", company: "Pixel", startDate: "2023-01", current: true, highlights: ["Shipped a design system used by 6 teams", "Improved Lighthouse score from 60 to 95"], technologies: ["React", "TypeScript", "CSS"] } });
    for (const name of ["React", "TypeScript", "CSS", "HTML", "Jest"]) await page.request.post("/api/profile/skills", { data: { name } });
    await page.request.post("/api/resumes", { data: { title: "Frontend Resume" } });
    await page.request.post("/api/resumes", { data: { title: "Generic Resume" } });

    await page.goto("/jobs");
    await page.getByLabel("Job description").fill(JD);
    await page.getByLabel("Company").fill("Pixel Labs");
    await page.getByRole("button", { name: "Match my profile" }).click();

    const score = page.getByTestId("match-score");
    await expect(score).toBeVisible();
    expect(Number((await score.textContent())!.replace("%", ""))).toBeGreaterThanOrEqual(50);
    await expect(page.getByText("Best resume for this job")).toBeVisible();
    await expect(page.getByText("Best", { exact: true })).toBeVisible();
    await expect(page.getByText("Next.js · required").or(page.getByText("Next.js"))).toBeVisible();
    await expect(page.getByText("Skills to learn")).toBeVisible();

    // History persists
    await page.reload();
    await expect(page.getByRole("button", { name: /Frontend Developer · Pixel Labs/ })).toBeVisible();
  });

  test("validates input", async ({ page }) => {
    await register(page);
    await page.goto("/jobs");
    await page.getByLabel("Job URL").fill("not-a-url");
    await page.getByRole("button", { name: "Match my profile" }).click();
    await expect(page.getByText("Enter a valid URL")).toBeVisible();
    await expect(page.getByText(/at least 80 characters/)).toBeVisible();
  });
});
