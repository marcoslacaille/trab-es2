import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:8100';

export default defineConfig({
	testDir: './e2e',
	workers: 1,
	fullyParallel: false,
	reporter: 'list',
	timeout: 60000,
	use: {
		baseURL,
		channel: 'chrome',
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		isMobile: true,
		hasTouch: true,
		trace: 'retain-on-failure',
	},
	webServer: {
		command: 'npm start -- --host 127.0.0.1 --port 8100',
		url: baseURL,
		reuseExistingServer: false,
		timeout: 120000,
	},
});
