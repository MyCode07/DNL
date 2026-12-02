import { expect, test } from '@playwright/test';
import { HtmlValidate } from 'html-validate';
import { pages } from './pages.js';

const validator = new HtmlValidate({
    extends: ['html-validate:standard', 'html-validate:document'],
    rules: { 'heading-level': 'error' },
});

test.describe('Valid HTML', () => {
    for (const path of pages) {
        test(path, async ({ request, baseURL }) => {
            const response = await request.get(new URL(path, baseURL).href, {
                maxRedirects: 0,
                timeout: 10_000,
            });
            expect(response.ok(), path + ': HTTP ' + response.status()).toBeTruthy();
            expect(response.headers()['content-type']).toMatch(/^text\/html\b/i);

            const report = await validator.validateString(await response.text());
            const messages = report.results.flatMap(({ messages }) =>
                messages.map(
                    ({ line, column, ruleId, message }) =>
                        line + ':' + column + ' [' + ruleId + '] ' + message,
                ),
            );
            expect(report.valid, messages.join('\n')).toBe(true);
        });
    }
});
