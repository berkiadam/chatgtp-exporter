import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import {
  fetchConversation,
  saveConversationJson,
  fetchProjectsPage,
  fetchProjectConversationsPage,
  fetchAttachmentDownloadUrl,
  downloadAttachmentAsBase64
} from '../../src/api-client.js';
import { launchAuthenticatedBrowser } from '../../src/auth.js';
import * as fs from 'fs';

describe('API Client Integration Tests', () => {
  let browser: Browser;
  let context: BrowserContext;
  let page: Page;
  const tempBackupDir = './temp-backup-integration';

  beforeAll(async () => {
    // Launch headless chromium for mocking
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext();
    page = await context.newPage();

    // Intercept ChatGPT homepage to prevent actual network requests during testing
    await page.route('https://chatgpt.com/', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<html><body>ChatGPT Mock Home</body></html>'
      });
    });

    // Navigate to ChatGPT origin so fetch has a valid same-origin context
    await page.goto('https://chatgpt.com/');
  });

  afterAll(async () => {
    // Close browser resources
    if (browser) {
      await browser.close();
    }
    // Clean up the temporary backup folder
    if (fs.existsSync(tempBackupDir)) {
      fs.rmSync(tempBackupDir, { recursive: true, force: true });
    }
  });

  it('TC-02-01: Happy Path - successful fetch and save', async () => {
    const conversationId = 'test-id-200';
    const mockData = { id: conversationId, title: 'Test Conversation', mapping: {} };

    await page.route(`https://chatgpt.com/backend-api/conversation/${conversationId}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockData)
      });
    });

    const result = await fetchConversation(page, conversationId);
    expect(result).toEqual(mockData);

    const savedPath = await saveConversationJson(tempBackupDir, conversationId, result);
    expect(fs.existsSync(savedPath)).toBe(true);

    const fileContent = JSON.parse(fs.readFileSync(savedPath, 'utf8'));
    expect(fileContent).toEqual(mockData);

    await page.unroute(`https://chatgpt.com/backend-api/conversation/${conversationId}`);
  });

  it('TC-02-02: Auth error - 401 Unauthorized', async () => {
    const conversationId = 'test-id-401';

    await page.route(`https://chatgpt.com/backend-api/conversation/${conversationId}`, async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Unauthorized' })
      });
    });

    await expect(fetchConversation(page, conversationId)).rejects.toThrow('ChatGPT API error: 401 Unauthorized');
    await page.unroute(`https://chatgpt.com/backend-api/conversation/${conversationId}`);
  });

  it('TC-02-03: Not Found - 404 Not Found', async () => {
    const conversationId = 'test-id-404';

    await page.route(`https://chatgpt.com/backend-api/conversation/${conversationId}`, async (route) => {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Conversation not found' })
      });
    });

    await expect(fetchConversation(page, conversationId)).rejects.toThrow('ChatGPT API error: 404 Not Found');
    await page.unroute(`https://chatgpt.com/backend-api/conversation/${conversationId}`);
  });

  it('TC-02-04: Server error - 500 Internal Server Error', async () => {
    const conversationId = 'test-id-500';

    await page.route(`https://chatgpt.com/backend-api/conversation/${conversationId}`, async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'text/plain',
        body: 'Internal Server Error'
      });
    });

    await expect(fetchConversation(page, conversationId)).rejects.toThrow('ChatGPT API error: 500 Internal Server Error');
    await page.unroute(`https://chatgpt.com/backend-api/conversation/${conversationId}`);
  });

  it('TC-02-06: launchAuthenticatedBrowser cleans up browser instance on error', async () => {
    const invalidPath = './temp-invalid-state.json';
    fs.writeFileSync(invalidPath, 'invalid json content');

    const config = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: invalidPath
    };

    await expect(launchAuthenticatedBrowser(config)).rejects.toThrow();

    if (fs.existsSync(invalidPath)) {
      fs.unlinkSync(invalidPath);
    }
  });

  it('TC-04-04: fetchProjectsPage - successful fetch', async () => {
    const mockResponse = { items: [{ id: 'gizmo-1', name: 'Project A' }], cursor: 'next-cursor-1' };
    await page.route(/\/backend-api\/gizmos\/snorlax\/sidebar/, async (route) => {
      const headers = route.request().headers();
      expect(headers['chatgpt-account-id']).toBe('test-workspace');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockResponse)
      });
    });

    const result = await fetchProjectsPage(page, undefined, 'test-workspace');
    expect(result).toEqual(mockResponse);
    await page.unroute(/\/backend-api\/gizmos\/snorlax\/sidebar/);
  });

  it('TC-04-05: fetchProjectConversationsPage - successful fetch', async () => {
    const gizmoId = 'g-p-123';
    const mockResponse = { items: [{ id: 'conv-1', title: 'Conversation A' }], cursor: 'next-cursor-2' };
    const routeRegex = new RegExp(`/backend-api/gizmos/${gizmoId}/conversations`);
    await page.route(routeRegex, async (route) => {
      const headers = route.request().headers();
      expect(headers['chatgpt-account-id']).toBe('test-workspace-2');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockResponse)
      });
    });

    const result = await fetchProjectConversationsPage(page, gizmoId, undefined, 'test-workspace-2');
    expect(result).toEqual(mockResponse);
    await page.unroute(routeRegex);
  });

  it('TC-05-06: fetchAttachmentDownloadUrl - successful fetch', async () => {
    const fileId = 'file-id-abc';
    const mockResponse = { download_url: 'https://example.com/download/file-abc', file_name: 'test.png', mime_type: 'image/png' };
    
    await page.route(`https://chatgpt.com/backend-api/files/download/${fileId}`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockResponse)
      });
    });

    const result = await fetchAttachmentDownloadUrl(page, fileId);
    expect(result).toEqual(mockResponse);
    await page.unroute(`https://chatgpt.com/backend-api/files/download/${fileId}`);
  });

  it('TC-05-07: downloadAttachmentAsBase64 - successful download', async () => {
    const downloadUrl = 'https://example.com/download/file-abc';
    const rawContent = 'hello world';
    const expectedBase64 = Buffer.from(rawContent).toString('base64');

    await page.route(downloadUrl, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/octet-stream',
        body: Buffer.from(rawContent)
      });
    });

    const result = await downloadAttachmentAsBase64(page, { download_url: downloadUrl });
    expect(result).toBe(expectedBase64);
    await page.unroute(downloadUrl);
  });
});
