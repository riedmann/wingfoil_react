import { test, expect } from "@playwright/test";

test("test", async ({ page }) => {
  await page.goto("http://localhost:5173/login");
  await page.getByRole("textbox", { name: "Email" }).click();
  await page
    .getByRole("textbox", { name: "Email" })
    .fill("Andreas.riedmann@gmail.com");
  await page.getByRole("textbox", { name: "Email" }).press("Tab");
  await page.getByRole("textbox", { name: "Password" }).fill("Anderlson1");
  await page.getByRole("textbox", { name: "Password" }).press("Enter");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Detailed Statistics View" }).click();
  await page
    .getByRole("heading", { name: "Lombardia, Italia" })
    .first()
    .click();
  await page.getByRole("slider").click();
  await page.locator(".bg-muted").click();
});
