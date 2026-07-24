import { describe, it, expect, vi, afterEach } from 'vitest';
import { runFetchProcess } from '../../temp/test-fetch.js';
import * as auth from '../../src/auth.js';
import * as fs from 'fs';
import * as path from 'path';

describe('API Client E2E Tests', () => {
  const tempBackupDir = './temp-backup-e2e';

  afterEach(() => {
    vi.restoreAllMocks();
    if (fs.existsSync(tempBackupDir)) {
      fs.rmSync(tempBackupDir, { recursive: true, force: true });
    }
  });

  it('TC-02-05: should run full fetch process E2E with mocked API response', async () => {
    const conversationId = 'e2e-test-id';
    const mockData = { id: conversationId, title: 'E2E Test Chat', mapping: {} };

    // Mock handleAuthentication to do nothing (assume authenticated)
    const handleAuthSpy = vi.spyOn(auth, 'handleAuthentication').mockImplementation(async () => {});

    // Spy on launchAuthenticatedBrowser to intercept requests on the real Playwright page it returns
    const launchBrowserSpy = vi.spyOn(auth, 'launchAuthenticatedBrowser').mockImplementation(async (config) => {
      const { chromium } = await import('playwright');
      const browser = await chromium.launch({ headless: true });
      const context = await browser.newContext();
      const page = await context.newPage();

      // Intercept the chatgpt homepage and the conversation API request
      await page.route('https://chatgpt.com/', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'text/html',
          body: '<html><body>ChatGPT Mock Home</body></html>'
        });
      });

      await page.route(`https://chatgpt.com/backend-api/conversation/${conversationId}`, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mockData)
        });
      });

      // Navigate to setup base origin
      await page.goto('https://chatgpt.com/');

      return { browser, context, page };
    });

    // Mock loadConfig to use our temp backup directory
    const indexModule = await import('../../src/index.js');
    const loadConfigSpy = vi.spyOn(indexModule, 'loadConfig').mockReturnValue({
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './auth_state.json',
    });

    // Run the actual fetch process
    const savedPath = await runFetchProcess(conversationId);

    // Verify expectations
    expect(handleAuthSpy).toHaveBeenCalled();
    expect(launchBrowserSpy).toHaveBeenCalled();
    expect(fs.existsSync(savedPath)).toBe(true);

    const savedData = JSON.parse(fs.readFileSync(savedPath, 'utf8'));
    expect(savedData).toEqual(mockData);

    // Verify it is saved in the correct path structure
    const expectedPath = path.resolve(tempBackupDir, 'chats', 'workdir', `${conversationId}.json`);
    expect(path.resolve(savedPath)).toBe(expectedPath);
  });
});
