import { test, expect } from '@playwright/test';
import { pages } from './pages.js';

test('Internal links on selected pages', async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const origin = new URL(baseURL).origin;
    const links = new Map();
    const failures = [];

    for (const path of pages) {
        const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
        if (!response?.ok() || new URL(page.url()).origin !== origin) {
            failures.push(`${path}: HTTP ${response?.status()}, final URL ${page.url()}`);
            continue;
        }

        const hrefs = await page
            .locator('a[href]')
            .evaluateAll((anchors) =>
                anchors
                    .filter((anchor) => !anchor.getAttribute('href')?.trim().startsWith('#'))
                    .map((anchor) => anchor.href),
            );
        for (const href of hrefs) {
            const url = URL.parse(href);
            if (url?.origin !== origin || !['http:', 'https:'].includes(url.protocol)) continue;
            url.hash = '';
            const sources = links.get(url.href) ?? new Set();
            sources.add(path);
            links.set(url.href, sources);
        }
    }

    for (const [href, sources] of links) {
        let url = new URL(href);
        try {
            for (let redirects = 0; ; redirects++) {
                const response = await page.request.get(url.href, {
                    maxRedirects: 0,
                    timeout: 10_000,
                });
                const status = response.status();
                const location = response.headers().location;
                await response.dispose();
                if (status >= 400) throw new Error(`HTTP ${status} at ${url.href}`);
                if (![301, 302, 303, 307, 308].includes(status) || !location) break;
                url = new URL(location, url);
                if (url.origin !== origin || !['http:', 'https:'].includes(url.protocol)) break;
                if (redirects === 4) throw new Error('Too many internal redirects');
            }
        } catch (error) {
            failures.push(`${href}: ${error.message} (found on ${[...sources].join(', ')})`);
        }
    }

    console.log(`Checked ${links.size} unique internal URLs`);
    expect(failures, failures.join('\n')).toEqual([]);
});
