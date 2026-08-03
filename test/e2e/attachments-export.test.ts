import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import * as auth from '../../src/auth.js';
import { main } from '../../src/index.js';
import * as fs from 'fs';
import * as path from 'path';

function createMockConversation(id: string, title: string) {
  return {
    id,
    title,
    current_node: 'node-1',
    default_model_slug: 'gpt-4o',
    create_time: 1700000000,
    mapping: {
      'node-1': {
        id: 'node-1',
        parent: null,
        message: {
          id: 'msg-1',
          author: { role: 'user' },
          content: {
            parts: [
              'Here is the screenshot: ',
              {
                content_type: 'image_asset_pointer',
                asset_pointer: 'file-screenshot-1'
              }
            ]
          },
          metadata: {
            attachments: [
              {
                id: 'file-screenshot-1',
                name: 'screenshot.png',
                mime_type: 'image/png'
              }
            ]
          },
          create_time: 1700000000
        }
      }
    }
  };
}

describe('Attachments Export E2E Tests', () => {
  const tempBackupDir = './temp-backup-e2e-attachments';
  let logSpy: any;
  let errorSpy: any;

  beforeEach(() => {
    vi.restoreAllMocks();
    logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    
    if (fs.existsSync(tempBackupDir)) {
      fs.rmSync(tempBackupDir, { recursive: true, force: true });
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (fs.existsSync(tempBackupDir)) {
      fs.rmSync(tempBackupDir, { recursive: true, force: true });
    }
  });

  it('TC-05-09: should run CLI and download attachments, and skip if cached', async () => {
    const configPath = './temp-config-e2e-attachments.json';
    const testConfig = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './temp-auth-state.json'
    };
    
    fs.writeFileSync(configPath, JSON.stringify(testConfig, null, 2));

    const handleAuthSpy = vi.spyOn(auth, 'handleAuthentication').mockImplementation(async () => {});

    let downloadUrlHitCount = 0;

    const launchBrowserSpy = vi.spyOn(auth, 'launchAuthenticatedBrowser').mockImplementation(async () => {
      const { chromium } = await import('playwright');
      const browser = await chromium.launch({ headless: true });
      const context = await browser.newContext();
      const page = await context.newPage();

      // Intercept main ChatGPT page
      await page.route('https://chatgpt.com/', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'text/html',
          body: '<html><body>ChatGPT Mock Home</body></html>'
        });
      });

      // Intercept session info
      await page.route('https://chatgpt.com/api/auth/session', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            accessToken: 'e2e-access-token',
            accountId: 'e2e-account-id'
          })
        });
      });

      // Intercept projects listing API (gizmos/snorlax) to return empty
      await page.route(/.*backend-api\/gizmos\/snorlax\/sidebar.*/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ items: [], cursor: null })
        });
      });

      // Intercept conversations listing API
      await page.route(/.*backend-api\/conversations.*/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [
              { id: 'e2e-chat-att-1', title: 'Attachment Chat', create_time: 1700000000 }
            ],
            total: 1,
            limit: 28,
            offset: 0
          })
        });
      });

      // Intercept individual conversation details API
      await page.route(/.*backend-api\/conversation\/e2e-chat-att-1$/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createMockConversation('e2e-chat-att-1', 'Attachment Chat'))
        });
      });

      // Mock files/download API
      await page.route(/.*backend-api\/files\/download\/file-screenshot-1/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            download_url: 'https://example.com/download/screenshot-1',
            file_name: 'screenshot.png',
            mime_type: 'image/png'
          })
        });
      });

      // Mock file download S3 URL
      await page.route('https://example.com/download/screenshot-1', async (route) => {
        downloadUrlHitCount++;
        await route.fulfill({
          status: 200,
          contentType: 'image/png',
          body: Buffer.from('mock image binary content')
        });
      });

      await page.goto('https://chatgpt.com/');

      return { browser, context, page };
    });

    // Run the main process
    const originalArgv = process.argv;
    process.argv = [...originalArgv.slice(0, 2), configPath];
    
    try {
      await main();
    } finally {
      process.argv = originalArgv;
      if (fs.existsSync(configPath)) {
        fs.unlinkSync(configPath);
      }
    }

    expect(handleAuthSpy).toHaveBeenCalled();
    expect(launchBrowserSpy).toHaveBeenCalled();

    // Verify summary output logs
    const loggedTexts = logSpy.mock.calls.map((c: any) => c.join(' ')).join('\n');
    expect(loggedTexts).toContain('Mentett chatek száma: 1');

    // Check chats directory
    const chatsDir = path.join(tempBackupDir, 'chats');
    expect(fs.existsSync(chatsDir)).toBe(true);

    const files = fs.readdirSync(chatsDir).filter(f => f.endsWith('.md'));
    expect(files.length).toBe(1);
    expect(files[0]).toBe('001-attachment-chat.md');

    // Check attachment exists
    const attachmentPath = path.join(chatsDir, 'attachments', '001-screenshot.png');
    expect(fs.existsSync(attachmentPath)).toBe(true);
    expect(fs.readFileSync(attachmentPath, 'utf8')).toBe('mock image binary content');
    expect(downloadUrlHitCount).toBe(1);

    // Run main process again to verify cache skip
    fs.writeFileSync(configPath, JSON.stringify(testConfig, null, 2));
    process.argv = [...originalArgv.slice(0, 2), configPath];
    
    try {
      await main();
    } finally {
      process.argv = originalArgv;
      if (fs.existsSync(configPath)) {
        fs.unlinkSync(configPath);
      }
    }

    // Verify download count is still 1 (skipped download!)
    expect(downloadUrlHitCount).toBe(1);
  });
});
