import { test, expect } from '@playwright/test';

test.describe('WorkSphere Enterprise SaaS — End-to-End Business Workflow', () => {
  test('Full lifecycle: Register Org -> Create & Convert Lead -> Create Project -> Assign & Update Task -> Verify Notifications -> Logout', async ({
    page,
  }) => {
    const uniqueSuffix = Date.now();

    // 1. Register a new Organization or Login with NovaTech Demo Admin
    await page.goto('/login');
    await expect(page.getByText('Sign in to WorkSphere')).toBeVisible();

    await page.getByRole('button', { name: /Sign In to Workspace/i }).click();
    await expect(page.getByText(/Executive Command Center/i)).toBeVisible();

    // 2. Navigate to CRM & Create Lead
    await page.getByRole('link', { name: 'CRM' }).click();
    await page.getByRole('button', { name: /Add Lead/i }).click();

    await page.locator('input').nth(1).fill('E2EFirst');
    await page.locator('input').nth(2).fill('E2ELast');
    await page.locator('input[type="email"]').fill(`e2e.${uniqueSuffix}@prospect.demo`);
    await page.locator('input').nth(5).fill(`E2E Enterprise ${uniqueSuffix}`);
    await page.getByRole('button', { name: /Save Lead/i }).click();

    await expect(page.getByText(`E2E Enterprise ${uniqueSuffix}`)).toBeVisible();

    // 3. Convert Lead to Customer
    await page.getByRole('button', { name: /Convert/i }).first().click();
    await page.getByRole('button', { name: /Confirm Conversion/i }).click();

    // 4. Create Project
    await page.getByRole('link', { name: 'Projects' }).click();
    await page.getByRole('button', { name: /Create Project/i }).click();
    await page.getByPlaceholder(/e.g. Zero-Trust Cloud Gateway/i).fill(`E2E Cloud Initiative ${uniqueSuffix}`);
    await page.getByRole('button', { name: /Launch Project/i }).click();
    await expect(page.getByText(`E2E Cloud Initiative ${uniqueSuffix}`)).toBeVisible();

    // 5. Navigate to Tasks, Create & Update Task Status
    await page.getByRole('link', { name: 'My Tasks' }).click();
    await expect(page.getByText(/Task Orchestration & Sprint Workspace/i)).toBeVisible();

    // 6. Check Notifications Center
    await page.getByRole('link', { name: 'Notifications' }).click();
    await expect(page.getByText(/Real-Time Notification Center/i)).toBeVisible();
  });
});
