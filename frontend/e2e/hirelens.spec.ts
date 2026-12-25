import path from "node:path";
import { expect, test } from "@playwright/test";

const HR_EMAIL = process.env.E2E_HR_EMAIL ?? "hr@hirelens.local";
const HR_PASSWORD = process.env.E2E_HR_PASSWORD ?? "HireLensDev!2026";
const SAMPLE_RESUME = path.resolve(
  import.meta.dirname,
  "../../sample_resumes/ananya_verma_ai_engineer.docx",
);

test("HireLens AI full HR recruitment workflow verification", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  await page.goto("/");

  // 1. HR Login & Dashboard KPI verification
  await expect(
    page.getByRole("button", { name: /sign in to workspace/i }),
  ).toBeVisible();
  await page.getByLabel("HR Email").fill(HR_EMAIL);
  await page.getByLabel("Password").fill(HR_PASSWORD);
  await page.getByRole("button", { name: /sign in to workspace/i }).click();

  await expect(page.getByText("API Connected")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Dashboard" }),
  ).toBeVisible();
  await expect(page.getByText("Resumes Processed").first()).toBeVisible();
  await expect(page.getByText("Shortlisted", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Contacts Extracted").first()).toBeVisible();

  // Verify simplified 5-module primary sidebar
  const primaryNav = page.getByRole("navigation", {
    name: "Primary navigation",
  });
  for (const label of [
    "Dashboard",
    "Jobs",
    "Candidates",
    "Shortlisted",
    "Interviews",
  ]) {
    await expect(primaryNav.getByRole("link", { name: label })).toBeVisible();
  }

  // 2. Candidates: Batch Upload, Duplicate Detection & Semantic Search
  await primaryNav.getByRole("link", { name: "Candidates" }).click();
  await expect(page).toHaveURL(/\/candidates$/);

  await page.getByRole("button", { name: /upload resumes/i }).click();
  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles(SAMPLE_RESUME);
  await page.getByRole("button", { name: /^Upload \(1\)$/ }).click();

  await expect(
    page.getByText(/Processed 1 file\(s\):/i),
  ).toBeVisible({ timeout: 120_000 });

  // Re-upload same file to verify SHA-256 duplicate prevention
  await fileInput.setInputFiles(SAMPLE_RESUME);
  await page.getByRole("button", { name: /^Upload \(1\)$/ }).click();
  await expect(page.getByText(/Already ingested/i)).toBeVisible({
    timeout: 30_000,
  });

  // Semantic Resume Search
  await page
    .getByLabel("Semantic resume search query")
    .fill("Qdrant LangGraph hybrid retrieval Python FastAPI");
  await page.getByRole("button", { name: /search passages/i }).click();
  await expect(page.getByText(/matching passage\(s\) for/i)).toBeVisible({
    timeout: 30_000,
  });

  // Open Ananya Verma profile and verify contact privacy + shortlist trigger
  await page
    .locator("div.rounded-xl", { hasText: "ananya_verma_ai_engineer.docx" })
    .filter({ has: page.getByRole("link", { name: /view profile/i }) })
    .first()
    .getByRole("link", { name: /view profile/i })
    .click();
  await expect(page).toHaveURL(/\/candidates\/[^/]+$/);
  await expect(page.getByText(/Privacy notice:/i)).toBeVisible();
  await expect(
    page.getByText("ananya.verma@example.dev"),
  ).not.toBeVisible();

  await page
    .getByPlaceholder("HR decision rationale or shortlisting note...")
    .fill("Verified LangGraph + Qdrant experience in Playwright E2E");
  await page
    .getByRole("button", { name: /shortlist & extract contact/i })
    .click();
  await expect(
    page.getByText(/Contact extraction status:/i),
  ).toBeVisible({ timeout: 30_000 });

  // 3. Shortlisted Workspace: Contact reveal, Verify/Correct, Outreach & Interview
  await primaryNav.getByRole("link", { name: "Shortlisted" }).click();
  await expect(page).toHaveURL(/\/shortlisted$/);

  await page
    .getByRole("button", { name: /Ananya Verma/i })
    .first()
    .click();
  await expect(
    page.getByText("Shortlisted Candidate Contact Details"),
  ).toBeVisible();
  await expect(page.getByText("+919845011223").first()).toBeVisible();

  await page.getByRole("button", { name: /verify \/ correct/i }).click();
  const emailField = page.locator('input[type="email"]').last();
  await emailField.fill("ananya.verma.pw@example.dev");
  await page.getByLabel("Email verified").check();
  await page
    .getByPlaceholder("Audit reason for verification or correction...")
    .fill("Playwright E2E verified email correction");
  await page.getByRole("button", { name: /save contact/i }).click();

  await expect(
    page.getByText("ananya.verma.pw@example.dev").first(),
  ).toBeVisible();
  await expect(
    page.getByText(/Original: ananya\.verma/i).first(),
  ).toBeVisible();

  // Outreach consent guard: Authorize button disabled until consent checked
  const authorizeBtn = page.getByRole("button", {
    name: /authorize outreach/i,
  });
  await expect(authorizeBtn).toBeDisabled();
  await page.getByRole("button", { name: /save draft/i }).click();
  await expect(
    page.locator("li", { hasText: /Interview Invitation/i }).first(),
  ).toBeVisible();

  // Schedule interview
  const uniqueInterviewer = `PW Panel ${Date.now()}`;
  await page.locator('input[type="datetime-local"]').fill("2026-12-27T11:30");
  await page.getByPlaceholder("Interviewer name").fill(uniqueInterviewer);
  await page
    .getByPlaceholder("Meeting link or room (optional)")
    .fill("https://meet.example.com/pw-round");
  await page
    .getByRole("button", { name: /schedule interview/i })
    .click();
  await expect(
    page.getByText(/Interview Scheduled/i).first(),
  ).toBeVisible({ timeout: 20_000 });

  // 4. Interviews Page: Upcoming List, Calendar View & Feedback Update
  await primaryNav.getByRole("link", { name: "Interviews" }).click();
  await expect(page).toHaveURL(/\/interviews$/);
  await expect(page.getByText(uniqueInterviewer).first()).toBeVisible();

  await page.getByRole("button", { name: /calendar view/i }).click();
  await expect(page.getByText(uniqueInterviewer).first()).toBeVisible();
  await page.getByRole("button", { name: /upcoming list/i }).click();

  const card = page
    .locator("div.rounded-xl", { hasText: uniqueInterviewer })
    .first();
  await card.getByRole("button", { name: /update feedback/i }).click();
  await card.locator("select").selectOption("completed");
  await card
    .getByPlaceholder("Interview feedback summary...")
    .fill("Strong RAG architecture verified via Playwright.");
  await card.getByRole("button", { name: /save interview update/i }).click();
  await expect(
    card.getByText("Strong RAG architecture verified via Playwright."),
  ).toBeVisible();

  // 5. Jobs & Batched LangGraph Workflow Execution
  await primaryNav.getByRole("link", { name: "Jobs" }).click();
  await expect(page).toHaveURL(/\/jobs$/);

  const uniqueTitle = `Playwright AI Engineer ${Date.now()}`;
  await page.getByLabel("Job Title (optional override)").fill(uniqueTitle);
  await page
    .getByLabel("Job Description")
    .fill(
      "We need an AI Engineer skilled in Python, FastAPI, LangGraph, Qdrant hybrid retrieval, and PostgreSQL.",
    );
  await page.getByRole("button", { name: /analyze & create job/i }).click();
  await expect(
    page.getByRole("heading", { name: uniqueTitle }),
  ).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: /preview hybrid match/i }).click();
  await expect(
    page.getByText(/Hybrid Retrieval Candidates/i),
  ).toBeVisible({ timeout: 30_000 });

  await page.getByRole("button", { name: /start workflow/i }).click();
  await expect(page).toHaveURL(/\/workflows\?threadId=/, { timeout: 60_000 });

  await page
    .getByLabel("HR Approval Comments")
    .fill("Approved via Playwright E2E.");
  await page
    .getByRole("button", { name: /approve criteria & evaluate candidates/i })
    .click();

  await expect(
    page.getByRole("heading", { name: /candidate comparison/i }),
  ).toBeVisible({ timeout: 150_000 });

  expect(pageErrors).toEqual([]);
});
