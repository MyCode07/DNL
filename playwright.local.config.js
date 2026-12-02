import { defineConfig, devices } from '@playwright/test';

const site = new URL(process.env.TEST_BASE_URL ?? 'https://dnl.local');
if (!['http:', 'https:'].includes(site.protocol) || site.hostname !== 'dnl.local') {
    throw new Error('TEST_BASE_URL must point to the local dnl.local WordPress site.');
}

export default defineConfig({
    testDir: './build/browser/local',
    testMatch: '**/*.test.js',
    forbidOnly: Boolean(process.env.CI),
    workers: 1,
    timeout: 45_000,
    use: {
        ...devices['Desktop Chrome'],
        baseURL: site.origin,
        navigationTimeout: 30_000,
        trace: 'retain-on-failure',
    },
});
