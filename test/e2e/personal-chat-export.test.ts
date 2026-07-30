import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import * as auth from '../../src/auth.js';
import { main, loadConfig } from '../../src/index.js';
import * as fs from 'fs';
import * as path from 'path';

function createMockConversation(id: string, title: string) {
  return {
    id,
    title,
    current_node: 'node-2',
    default_model_slug: 'gpt-4o',
    create_time: 1700000000,
    mapping: {
      'node-1': {
        id: 'node-1',
        parent: null,
        message: {
          id: 'msg-1',
          author: { role: 'user' },
          content: { parts: [`Query for ${title}`] },
          create_time: 1700000000
        }
      },
      'node-2': {
        id: 'node-2',
        parent: 'node-1',
        message: {
          id: 'msg-2',
          author: { role: 'assistant' },
          content: { parts: [`Reply for ${title}`] },
          create_time: 1700000001
        }
      }
    }
  };
}

describe('Personal Chat Export E2E Tests', () => {
  const tempBackupDir = './temp-backup-e2e-personal';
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

  it('TC-03-12: should run the entire CLI main process end-to-end and export chats', async () => {
    // Mock loadConfig to return our test configuration
    const configPath = './temp-config-e2e.json';
    const testConfig = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './temp-auth-state.json'
    };
    
    fs.writeFileSync(configPath, JSON.stringify(testConfig, null, 2));

    // Mock handleAuthentication to bypass login check
    const handleAuthSpy = vi.spyOn(auth, 'handleAuthentication').mockImplementation(async () => {});

    // Spy on launchAuthenticatedBrowser to intercept Playwright page routing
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
            account: { id: 'e2e-account-id' }
          })
        });
      });

      // Intercept projects listing API (gizmos/snorlax) to return empty items for regression safety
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
              { id: 'e2e-chat-1', title: 'Coffee Guide', create_time: 1700000000 },
              { id: 'e2e-chat-2', title: 'Tea Ceremony', create_time: 1700000001 },
              { id: 'e2e-chat-3', title: 'Matcha Prep', create_time: 1700000002 }
            ],
            total: 3,
            limit: 28,
            offset: 0
          })
        });
      });

      // Intercept individual conversation details API
      await page.route(/.*backend-api\/conversation\/e2e-chat-1$/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createMockConversation('e2e-chat-1', 'Coffee Guide'))
        });
      });

      await page.route(/.*backend-api\/conversation\/e2e-chat-2$/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createMockConversation('e2e-chat-2', 'Tea Ceremony'))
        });
      });

      await page.route(/.*backend-api\/conversation\/e2e-chat-3$/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createMockConversation('e2e-chat-3', 'Matcha Prep'))
        });
      });

      await page.goto('https://chatgpt.com/');

      return { browser, context, page };
    });

    // Run the main process
    // We override process.argv so index.ts loads our configPath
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

    // Verify authentication and browser launch was triggered
    expect(handleAuthSpy).toHaveBeenCalled();
    expect(launchBrowserSpy).toHaveBeenCalled();

    // Verify summary output logs
    // E.g. "Mentett chatek száma: 3"
    const loggedTexts = logSpy.mock.calls.map((c: any) => c.join(' ')).join('\n');
    expect(loggedTexts).toContain('Mentett chatek száma: 3');

    // Check directory structure and file contents
    const chatsDir = path.join(tempBackupDir, 'chats');
    expect(fs.existsSync(chatsDir)).toBe(true);

    const files = fs.readdirSync(chatsDir).filter(f => f.endsWith('.md'));
    expect(files.length).toBe(3);
    expect(files[0]).toBe('001-coffee-guide.md');
    expect(files[1]).toBe('002-tea-ceremony.md');
    expect(files[2]).toBe('003-matcha-prep.md');

    const content1 = fs.readFileSync(path.join(chatsDir, '001-coffee-guide.md'), 'utf8');
    expect(content1).toContain('conversation_id: "e2e-chat-1"');
    expect(content1).toContain('### Felhasználó\nQuery for Coffee Guide');
    expect(content1).toContain('### ChatGPT\nReply for Coffee Guide');
  });
});
