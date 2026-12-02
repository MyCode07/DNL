import { test, expect } from '@playwright/test';
import { pages } from './pages.js';

for (const path of pages) {
    test(`Page title on ${path}`, async ({ page }) => {
        const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
        expect(response?.ok(), `${path}: HTTP ${response?.status()}`).toBeTruthy();
        await expect(page).toHaveTitle(/\S/);
    });
}
