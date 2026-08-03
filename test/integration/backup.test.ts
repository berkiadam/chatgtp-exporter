import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from 'vitest';
import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { exportPersonalChats, exportProjects } from '../../src/backup.js';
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
          content: { parts: [`User query in ${title}`] },
          create_time: 1700000000
        }
      },
      'node-2': {
        id: 'node-2',
        parent: 'node-1',
        message: {
          id: 'msg-2',
          author: { role: 'assistant' },
          content: { parts: [`Assistant reply in ${title}`] },
          create_time: 1700000001
        }
      }
    }
  };
}

describe('Backup Coordinator Integration Tests', () => {
  let browser: Browser;
  let context: BrowserContext;
  let page: Page;
  const tempBackupDir = './temp-backup-integration-backup';

  beforeAll(async () => {
    browser = await chromium.launch({ headless: true });
  });

  afterAll(async () => {
    if (browser) {
      await browser.close();
    }
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    if (fs.existsSync(tempBackupDir)) {
      fs.rmSync(tempBackupDir, { recursive: true, force: true });
    }
    context = await browser.newContext();
    page = await context.newPage();

    // Default mock for session API
    await page.route('https://chatgpt.com/api/auth/session', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'mock-access-token',
          account: { id: 'mock-account-id' }
        })
      });
    });

    // Default mock for main ChatGPT page
    await page.route('https://chatgpt.com/', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<html><body>Mock ChatGPT Home</body></html>'
      });
    });

    await page.goto('https://chatgpt.com/');
  });

  afterEach(async () => {
    await context.close();
    if (fs.existsSync(tempBackupDir)) {
      fs.rmSync(tempBackupDir, { recursive: true, force: true });
    }
  });

  it('TC-03-08: Happy Path - should fetch all conversations across pages and convert to markdown', async () => {
    const config = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './auth_state.json'
    };

    // Mock page 1 of conversations list: offset 0, limit 28 -> return 2 items
    await page.route(/.*backend-api\/conversations\?offset=0.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            { id: 'chat-1', title: 'Világos Kávé', create_time: 1700000000 },
            { id: 'chat-2', title: 'Sötét Kávé', create_time: 1700000001 }
          ],
          total: 3,
          limit: 28,
          offset: 0
        })
      });
    });

    // Mock page 2 of conversations list: offset 28 -> return 1 item
    await page.route(/.*backend-api\/conversations\?offset=28.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            { id: 'chat-3', title: 'Zöld Tea', create_time: 1700000002 }
          ],
          total: 3,
          limit: 28,
          offset: 28
        })
      });
    });

    // Mock individual chat details API
    await page.route(/.*backend-api\/conversation\/chat-1$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(createMockConversation('chat-1', 'Világos Kávé'))
      });
    });

    await page.route(/.*backend-api\/conversation\/chat-2$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(createMockConversation('chat-2', 'Sötét Kávé'))
      });
    });

    await page.route(/.*backend-api\/conversation\/chat-3$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(createMockConversation('chat-3', 'Zöld Tea'))
      });
    });

    const summary = await exportPersonalChats(config, page);

    expect(summary).toEqual({ listed: 3, saved: 3, failed: 0 });

    const savedFiles = fs.readdirSync(path.join(tempBackupDir, 'chats')).filter(f => f.endsWith('.md'));
    expect(savedFiles.length).toBe(3);
    
    // Check naming
    expect(savedFiles[0]).toBe('001-vilagos-kave.md');
    expect(savedFiles[1]).toBe('002-sotet-kave.md');
    expect(savedFiles[2]).toBe('003-zold-tea.md');

    // Check content of 001
    const content = fs.readFileSync(path.join(tempBackupDir, 'chats', '001-vilagos-kave.md'), 'utf8');
    expect(content).toContain('conversation_id: "chat-1"');
    expect(content).toContain('### Felhasználó\nUser query in Világos Kávé');
    expect(content).toContain('### ChatGPT\nAssistant reply in Világos Kávé');
  });

  it('TC-03-09: Limit maxChats - should stop exporting once maxChats limit is reached', async () => {
    const config = {
      backupDir: tempBackupDir,
      maxChats: 1, // Only export 1 chat
      headless: true,
      authStatePath: './auth_state.json'
    };

    await page.route(/.*backend-api\/conversations.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            { id: 'chat-1', title: 'Világos Kávé', create_time: 1700000000 },
            { id: 'chat-2', title: 'Sötét Kávé', create_time: 1700000001 }
          ],
          total: 2,
          limit: 28,
          offset: 0
        })
      });
    });

    await page.route(/.*backend-api\/conversation\/chat-1$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(createMockConversation('chat-1', 'Világos Kávé'))
      });
    });

    const summary = await exportPersonalChats(config, page);

    expect(summary).toEqual({ listed: 1, saved: 1, failed: 0 });

    const savedFiles = fs.readdirSync(path.join(tempBackupDir, 'chats')).filter(f => f.endsWith('.md'));
    expect(savedFiles.length).toBe(1);
    expect(savedFiles[0]).toBe('001-vilagos-kave.md');
  });

  it('TC-03-10: Auth Error - should throw error when conversation list API returns 401 Unauthorized', async () => {
    const config = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './auth_state.json'
    };

    await page.route(/.*backend-api\/conversations.*/, async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Unauthorized' })
      });
    });

    await expect(exportPersonalChats(config, page)).rejects.toThrow('ChatGPT API error: 401 Unauthorized');
  });

  it('TC-03-11: Tolerates single chat fetch error - should log failure and continue with other chats', async () => {
    const config = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './auth_state.json'
    };

    await page.route(/.*backend-api\/conversations.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            { id: 'chat-1', title: 'Chat 1 Success', create_time: 1700000000 },
            { id: 'chat-2', title: 'Chat 2 Fail 500', create_time: 1700000001 },
            { id: 'chat-3', title: 'Chat 3 Success', create_time: 1700000002 }
          ],
          total: 3,
          limit: 28,
          offset: 0
        })
      });
    });

    // Chat 1: Success
    await page.route(/.*backend-api\/conversation\/chat-1$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(createMockConversation('chat-1', 'Chat 1 Success'))
      });
    });

    // Chat 2: Fail 500
    await page.route(/.*backend-api\/conversation\/chat-2$/, async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'text/plain',
        body: 'Internal Server Error'
      });
    });

    // Chat 3: Success
    await page.route(/.*backend-api\/conversation\/chat-3$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(createMockConversation('chat-3', 'Chat 3 Success'))
      });
    });

    const summary = await exportPersonalChats(config, page);

    expect(summary).toEqual({ listed: 3, saved: 2, failed: 1 });

    const savedFiles = fs.readdirSync(path.join(tempBackupDir, 'chats')).filter(f => f.endsWith('.md'));
    expect(savedFiles.length).toBe(2);
    
    // Naming should be contiguous
    expect(savedFiles[0]).toBe('001-chat-1-success.md');
    expect(savedFiles[1]).toBe('002-chat-3-success.md');
  });

  it('TC-03-12b: Excludes project-associated conversations - should skip items with a g-p- conversation_template_id', async () => {
    const config = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './auth_state.json'
    };

    // Page 1: one personal chat + one project chat that "slipped through" the API filter.
    await page.route(/.*backend-api\/conversations\?offset=0.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            { id: 'chat-1', title: 'Personal Chat', create_time: 1700000000 },
            { id: 'chat-2', title: 'Project Chat', create_time: 1700000001, conversation_template_id: 'g-p-abc123' }
          ],
          total: 2,
          limit: 28,
          offset: 0
        })
      });
    });

    // Page 2: no more items, ends pagination regardless of the listed/total bookkeeping.
    await page.route(/.*backend-api\/conversations\?offset=28.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], total: 2, limit: 28, offset: 28 })
      });
    });

    await page.route(/.*backend-api\/conversation\/chat-1$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(createMockConversation('chat-1', 'Personal Chat'))
      });
    });

    // If the client-side filter fails to skip the project chat, this route would be hit
    // and the test would still pass on count alone, so we assert on file names too.
    await page.route(/.*backend-api\/conversation\/chat-2$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(createMockConversation('chat-2', 'Project Chat'))
      });
    });

    const summary = await exportPersonalChats(config, page);

    expect(summary).toEqual({ listed: 1, saved: 1, failed: 0 });

    const savedFiles = fs.readdirSync(path.join(tempBackupDir, 'chats')).filter(f => f.endsWith('.md'));
    expect(savedFiles.length).toBe(1);
    expect(savedFiles[0]).toBe('001-personal-chat.md');
  });

  it('TC-05-08: should download attachments, handle caching, and retry on failure', async () => {
    const config = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './auth_state.json'
    };

    // Mock conversations list with a chat containing an attachment
    await page.route(/.*backend-api\/conversations\?offset=0.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [{ id: 'chat-att', title: 'Attachment Chat', create_time: 1700000000 }],
          total: 1,
          limit: 28,
          offset: 0
        })
      });
    });

    // Mock individual chat details containing attachment part and metadata
    const mockChatData = {
      id: 'chat-att',
      title: 'Attachment Chat',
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
                'Here is the doc: ',
                {
                  content_type: 'file_asset_pointer',
                  asset_pointer: 'file-xyz'
                }
              ]
            },
            metadata: {
              attachments: [
                {
                  id: 'file-xyz',
                  name: 'test-file.txt',
                  mime_type: 'text/plain'
                }
              ]
            },
            create_time: 1700000000
          }
        }
      }
    };

    await page.route(/.*backend-api\/conversation\/chat-att$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockChatData)
      });
    });

    // Mock files/download API to fail twice, then succeed
    let filesDownloadHitCount = 0;
    await page.route(/.*backend-api\/files\/download\/file-xyz/, async (route) => {
      filesDownloadHitCount++;
      if (filesDownloadHitCount < 3) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ detail: 'Internal server error' })
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            download_url: 'https://example.com/download/file-xyz',
            file_name: 'test-file.txt',
            mime_type: 'text/plain'
          })
        });
      }
    });

    // Mock file download S3 URL
    let downloadUrlHitCount = 0;
    await page.route('https://example.com/download/file-xyz', async (route) => {
      downloadUrlHitCount++;
      await route.fulfill({
        status: 200,
        contentType: 'text/plain',
        body: Buffer.from('attachment content base64 format')
      });
    });

    // Run first export
    const summary1 = await exportPersonalChats(config, page);
    expect(summary1).toEqual({ listed: 1, saved: 1, failed: 0 });

    // Verify file exists and has correct contents
    const attachmentPath = path.join(tempBackupDir, 'chats', 'attachments', '001-test-file.txt');
    expect(fs.existsSync(attachmentPath)).toBe(true);
    expect(fs.readFileSync(attachmentPath, 'utf8')).toBe('attachment content base64 format');

    // Verify retry behavior (hit count should be 3)
    expect(filesDownloadHitCount).toBe(3);
    expect(downloadUrlHitCount).toBe(1);

    // Run second export (caching check)
    // First, since exportPersonalChats rotates the markdown files in the backupDir chats root,
    // it will move the markdown file to backup/ folder, but leaves chats/attachments folder intact!
    // So the attachment file 001-test-file.txt will still exist in chats/attachments/.
    // Let's run the export again.
    const summary2 = await exportPersonalChats(config, page);
    expect(summary2).toEqual({ listed: 1, saved: 1, failed: 0 });

    // Caching check: download URL hit count should still be 1 (skipped second download!)
    expect(downloadUrlHitCount).toBe(1);
  });

  it('TC-06-01: exportProjects - should export project description if instructions are present', async () => {
    const config = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './auth_state.json'
    };

    // Mock projects page with instructions and without
    await page.route(/.*backend-api\/gizmos\/snorlax\/sidebar.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              gizmo: {
                gizmo: {
                  id: 'g-p-bmw320',
                  instructions: 'Ide jönnek a projekt beállítások ',
                  display: { name: 'BMW-320' }
                }
              }
            },
            {
              gizmo: {
                gizmo: {
                  id: 'g-p-empty',
                  instructions: '',
                  display: { name: 'Empty-Project' }
                }
              }
            }
          ]
        })
      });
    });

    // Mock project conversations page (empty list to keep it fast)
    await page.route(/.*backend-api\/gizmos\/g-p-bmw320\/conversations.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [] })
      });
    });
    await page.route(/.*backend-api\/gizmos\/g-p-empty\/conversations.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [] })
      });
    });

    // Run exportProjects
    const savedIds = await exportProjects(config, page);
    expect(savedIds).toBeInstanceOf(Set);

    // Verify BMW-320 description file exists
    const descPath = path.join(tempBackupDir, 'projects', 'bmw-320', '000-project-description.md');
    expect(fs.existsSync(descPath)).toBe(true);
    expect(fs.readFileSync(descPath, 'utf8')).toBe('Ide jönnek a projekt beállítások ');

    // Verify Empty-Project has NO description file
    const emptyDescPath = path.join(tempBackupDir, 'projects', 'empty-project', '000-project-description.md');
    expect(fs.existsSync(emptyDescPath)).toBe(false);
  });

  it('TC-06-02: should successfully clean file-service:// scheme and download attachment', async () => {
    const config = {
      backupDir: tempBackupDir,
      maxChats: null,
      headless: true,
      authStatePath: './auth_state.json'
    };

    // Mock projects page with RangeRoverL320 project
    await page.route(/.*backend-api\/gizmos\/snorlax\/sidebar.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              gizmo: {
                gizmo: {
                  id: 'g-p-rr320',
                  instructions: 'Range Rover project',
                  display: { name: 'RangeRoverL320' }
                }
              }
            }
          ]
        })
      });
    });

    // Mock project conversations page with one chat containing a file-service:// image
    const mockChatData = {
      id: 'chat-fileservice',
      title: 'FileService Test Chat',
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
                'Here is the image: ',
                {
                  content_type: 'image_asset_pointer',
                  asset_pointer: 'file-service://file-FT4ZhTaQW8o8oqCaUC8Rcc'
                }
              ]
            },
            metadata: {
              attachments: [
                {
                  id: 'file-service://file-FT4ZhTaQW8o8oqCaUC8Rcc',
                  name: 'FT4ZhTaQW8o8oqCaUC8Rcc.png',
                  mime_type: 'image/png'
                }
              ]
            },
            create_time: 1700000000
          }
        }
      }
    };

    await page.route(/.*backend-api\/gizmos\/g-p-rr320\/conversations.*/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            { id: 'chat-fileservice', title: 'FileService Test Chat', create_time: 1700000000 }
          ]
        })
      });
    });

    await page.route(/.*backend-api\/conversation\/chat-fileservice$/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockChatData)
      });
    });

    // Mock the download API with the STRIPPED file ID
    let downloadApiHit = false;
    await page.route(/.*backend-api\/files\/download\/file-FT4ZhTaQW8o8oqCaUC8Rcc/, async (route) => {
      downloadApiHit = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          download_url: 'https://example.com/download/file-FT4ZhTaQW8o8oqCaUC8Rcc',
          file_name: 'FT4ZhTaQW8o8oqCaUC8Rcc.png',
          mime_type: 'image/png'
        })
      });
    });

    // Mock the S3 file content download
    await page.route('https://example.com/download/file-FT4ZhTaQW8o8oqCaUC8Rcc', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from('mock-image-bytes')
      });
    });

    // Run exportProjects
    const savedIds = await exportProjects(config, page);
    expect(savedIds.has('chat-fileservice')).toBe(true);

    // Verify download hit was made with the stripped ID
    expect(downloadApiHit).toBe(true);

    // Verify local image file exists and contains correct data
    const attachmentPath = path.join(tempBackupDir, 'projects', 'rangeroverl320', 'attachments', '001-FT4ZhTaQW8o8oqCaUC8Rcc.png');
    expect(fs.existsSync(attachmentPath)).toBe(true);
    expect(fs.readFileSync(attachmentPath, 'utf8')).toBe('mock-image-bytes');
  });
});


