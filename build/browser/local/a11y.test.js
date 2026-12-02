import { expect, test } from '@playwright/test';
import axe from 'axe-core';
import { pages } from './pages.js';

const options = {
    iframes: false,
    rules: {
        'color-contrast': { enabled: false },
        'link-in-text-block': { enabled: false },
        'image-alt': { enabled: false },
        'meta-viewport': { enabled: false },
    },
};

test.describe('Accessibility', () => {
    for (const path of pages) {
        test(path, async ({ page }) => {
            const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
            expect(response?.ok(), path).toBeTruthy();
            await page.addScriptTag({ content: axe.source });
            const { violations } = await page.evaluate(
                (settings) => window.axe.run({ exclude: [['.wpcf7_hp_field']] }, settings),
                options,
            );
            const failures = violations
                .filter(({ impact }) => impact === 'serious' || impact === 'critical')
                .flatMap(({ id, nodes }) => nodes.map(({ html }) => id + ': ' + html));
            expect(failures, failures.join('\n')).toEqual([]);
        });
    }
});
