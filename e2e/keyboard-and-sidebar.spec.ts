import { api, create, createClient, createInvoice, expect, test, today, uniq } from "./helpers";

/** The sidebar lights the page you are on, and nothing above it that is another page. */
test("the sidebar lights only the page that is open", async ({ page }) => {
  const lit = () => page.locator("aside .nav-item.active, .sidebar .nav-item.active");
  const current = () => page.locator('.sidebar [aria-current="page"], aside [aria-current="page"]');

  await page.goto("/banking/reconcile");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // The parent group stays lit with its open child, as in the rest of the menu.
  await expect(lit()).toHaveText(["Accounting", "Bank Reconciliation"]);
  await expect(current()).toHaveText(["Bank Reconciliation"]);

  await page.goto("/settings/mcp");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(lit()).toHaveText(["AI Assistants"]);

  await page.goto("/invoices");
  await expect(lit()).toHaveText(["Invoices"]);
  await expect(current()).toHaveText(["Invoices"]);
});

test("the business menu closes when one of its links is followed", async ({ page }) => {
  await page.goto("/");
  await page.locator(".biz-switcher").click();
  const menu = page.getByRole("menu").filter({ hasText: "My Account" });
  await menu.getByRole("menuitem", { name: "My Account" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(menu).toHaveCount(0);
});

test("a recent expense card opens with Enter", async ({ page }) => {
  const vendor = uniq("Keyboard Supply");
  // The cards are the four newest expenses by date: tomorrow's stays among them.
  await create(page, "expenses", { vendor, amount: 12.5, date: today(1) });
  await page.goto("/expenses");
  const card = page.locator(".ui-receipt-card").filter({ hasText: vendor });
  await card.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("an agreement template opens with Enter, and its text shows the focus", async ({ page }) => {
  const name = uniq("Keyboard template");
  await api(page, "POST", "/api/agreements/templates", {
    name,
    title: "Design agreement",
    bodyHtml: "<p>Design a logo.</p>",
  });
  await page.goto("/agreements");
  await page.getByText("Templates", { exact: true }).click();
  await page.getByRole("row").filter({ hasText: name }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Edit template" });
  await expect(dialog).toBeVisible();
  // The box around the text gets the ring the other fields have.
  const editor = dialog.locator(".ui-rich-editor");
  const outline = () => editor.locator("..").evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(await outline()).toBe("none");
  await editor.focus();
  expect(await outline()).toBe("solid");
});

test("a project's invoice opens with Enter", async ({ page }) => {
  const client = await createClient(page);
  const project = await create(page, "projects", {
    title: uniq("Keyboard project"),
    clientSourceId: client.sourceId,
  });
  const invoice = await createInvoice(page, client.sourceId, 120, {
    projectSourceId: project.sourceId,
  });
  await page.goto(`/projects/${project.sourceId}`);
  await page.getByRole("tab", { name: "Invoices" }).click();
  await page.getByRole("row").filter({ hasText: invoice.invoiceNumber }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/invoices/${invoice.sourceId}$`));
});

test("the timer's header buttons are at least 24 px each way", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("button", { name: "Open timer" }).click();
  for (const name of ["Pop out timer", "Minimize", "Close timer (tracked time is kept)"]) {
    const box = await page.getByRole("button", { name, exact: true }).boundingBox();
    expect(box?.width, name).toBeGreaterThanOrEqual(24);
    expect(box?.height, name).toBeGreaterThanOrEqual(24);
  }
});
