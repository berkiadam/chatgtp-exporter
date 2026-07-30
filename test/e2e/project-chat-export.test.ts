import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import * as auth from '../../src/auth.js';
import { main } from '../../src/index.js';
import * as fs from 'fs';
import * as path from 'path';

function createMockConversation(id: string, title: string, wsId?: string) {
  return {
    id,
    title,
    current_node: 'node-2',
    default_model_slug: 'gpt-4o',
    create_time: 1700000000,
    workspace_id: wsId,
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

describe('Project Chat Export E2E Tests', () => {
  const tempBackupDir = './temp-backup-e2e-project';
  let logSpy: any;
  let errorSpy: any;
  let stdoutWriteSpy: any;

  beforeEach(() => {
    vi.restoreAllMocks();
    // logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    // errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    stdoutWriteSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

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

  it('TC-04-10: should run main and export project chats with rotation, output indicators, and deduplicate personal chats', async () => {
    // Write pre-existing projects dir with a file to test rotation
    const projectsDir = path.join(tempBackupDir, 'projects');
    const oldProjectDir = path.join(projectsDir, 'old-project');
    fs.mkdirSync(oldProjectDir, { recursive: true });
    fs.writeFileSync(path.join(oldProjectDir, 'old-chat.md'), 'old content');

    const configPath = './temp-config-e2e-proj.json';
    const testConfig = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './temp-auth-state-proj.json'
    };
    fs.writeFileSync(configPath, JSON.stringify(testConfig, null, 2));

    const handleAuthSpy = vi.spyOn(auth, 'handleAuthentication').mockImplementation(async () => {});
    const launchBrowserSpy = vi.spyOn(auth, 'launchAuthenticatedBrowser').mockImplementation(async () => {
      const { chromium } = await import('playwright');
      const browser = await chromium.launch({ headless: true });
      const context = await browser.newContext();
      const page = await context.newPage();

      // Intercept ChatGPT homepage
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
            accessToken: 'e2e-proj-access-token',
            account: { id: 'e2e-proj-account-id' }
          })
        });
      });

      // Intercept projects (gizmos/snorlax)
      await page.route(/.*backend-api\/gizmos\/snorlax\/sidebar.*/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [
              {
                gizmo: {
                  id: 'g-p-A',
                  display: { name: 'Projekt-A' }
                }
              },
              {
                gizmo: {
                  id: 'g-p-B',
                  display: { name: 'Projekt-B' }
                }
              }
            ],
            cursor: null
          })
        });
      });

      // Intercept project csevegések
      await page.route(/.*backend-api\/gizmos\/g-p-A\/conversations.*/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [
              { id: 'proj-chat-1', title: 'Project Chat 1' }
            ],
            cursor: null
          })
        });
      });

      await page.route(/.*backend-api\/gizmos\/g-p-B\/conversations.*/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [],
            cursor: null
          })
        });
      });

      // Intercept personal csevegések (using regex that doesn't match gizmos/conversations)
      await page.route(/\/backend-api\/conversations(\?|$)/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            items: [
              { id: 'proj-chat-1', title: 'Project Chat 1' }, // Should be deduplicated
              { id: 'personal-chat-2', title: 'Personal Chat 2' }
            ],
            total: 2,
            limit: 28,
            offset: 0
          })
        });
      });

      // Intercept individual conversation details
      await page.route(/.*backend-api\/conversation\/proj-chat-1$/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createMockConversation('proj-chat-1', 'Project Chat 1', 'e2e-proj-account-id'))
        });
      });

      await page.route(/.*backend-api\/conversation\/personal-chat-2$/, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(createMockConversation('personal-chat-2', 'Personal Chat 2'))
        });
      });

      await page.goto('https://chatgpt.com/');
      return { browser, context, page };
    });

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

    // Verify rotation of old projects
    const backupDir = path.join(projectsDir, 'backup');
    expect(fs.existsSync(backupDir)).toBe(true);
    const backupContents = fs.readdirSync(backupDir);
    expect(backupContents.length).toBe(1);
    expect(fs.existsSync(path.join(backupDir, backupContents[0], 'old-project', 'old-chat.md'))).toBe(true);

    // Verify project files are written with project name in frontmatter
    const projADir = path.join(projectsDir, 'projekt-a');
    expect(fs.existsSync(projADir)).toBe(true);
    const projAFiles = fs.readdirSync(projADir);
    expect(projAFiles.length).toBe(1);
    expect(projAFiles[0]).toBe('001-project-chat-1.md');
    const contentA = fs.readFileSync(path.join(projADir, projAFiles[0]), 'utf8');
    expect(contentA).toContain('project: "Projekt-A"');

    // Verify personal chats directory contains only personal-chat-2 (deduplication check)
    const chatsDir = path.join(tempBackupDir, 'chats');
    expect(fs.existsSync(chatsDir)).toBe(true);
    const chatsFiles = fs.readdirSync(chatsDir).filter(f => f.endsWith('.md'));
    expect(chatsFiles.length).toBe(1);
    expect(chatsFiles[0]).toBe('001-personal-chat-2.md');

    // Verify stdout indicator for project saves
    const writtenTexts = stdoutWriteSpy.mock.calls.map((c: any) => c.join(' ')).join('');
    expect(writtenTexts).toContain('saving project: Projekt-A');
    // Verify the progress indicator starts at 0/N and increments up to N/N
    expect(writtenTexts).toContain('saving project: Projekt-A 0/1');
    expect(writtenTexts).toContain('saving project: Projekt-A 1/1');
  });
});
