import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import { handleAuthentication, validateSession, runInteractiveLogin } from '../../src/auth.js';
import { chromium } from 'playwright';

// Mock playwright module
vi.mock('playwright', () => {
  const mockPage = {
    goto: vi.fn(),
    url: vi.fn(),
    isClosed: vi.fn(),
    close: vi.fn(),
    evaluate: vi.fn(),
  };

  const mockContext = {
    newPage: vi.fn().mockResolvedValue(mockPage),
    storageState: vi.fn(),
    addInitScript: vi.fn().mockResolvedValue(undefined),
    close: vi.fn(),
  };

  const mockBrowser = {
    newContext: vi.fn().mockResolvedValue(mockContext),
    close: vi.fn(),
  };

  const mockChromium = {
    launch: vi.fn().mockResolvedValue(mockBrowser),
  };

  return {
    chromium: mockChromium,
  };
});

describe('E2E Authentication & Session Management', () => {
  const authStatePath = './test_auth_state.json';

  // Get references to the mocked objects to control them per test
  let mockBrowser: any;
  let mockContext: any;
  let mockPage: any;

  beforeEach(async () => {
    // Clean up test file if exists
    if (fs.existsSync(authStatePath)) {
      fs.unlinkSync(authStatePath);
    }

    // Retrieve references from the mocked module
    const playwright = await import('playwright');
    mockBrowser = await playwright.chromium.launch();
    mockContext = await mockBrowser.newContext();
    mockPage = await mockContext.newPage();

    // Reset default mock implementations
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (fs.existsSync(authStatePath)) {
      fs.unlinkSync(authStatePath);
    }
  });

  it('TC-01-04: Happy Path - Successful interactive login', async () => {
    // Arrange
    let urlCallCount = 0;
    mockPage.goto.mockResolvedValue(undefined);
    mockPage.isClosed.mockReturnValue(false);
    
    // Simulate user redirecting after manual login
    mockPage.url.mockImplementation(() => {
      urlCallCount++;
      if (urlCallCount >= 3) {
        return 'https://chatgpt.com/';
      }
      return 'https://chatgpt.com/auth/login';
    });
    
    mockPage.evaluate.mockResolvedValue({ user: { name: 'Test User' } });

    mockContext.storageState.mockImplementation(async (opts: any) => {
      fs.writeFileSync(opts.path, JSON.stringify({ cookies: [{ name: 'session', value: '123' }] }));
      return { cookies: [], origins: [] };
    });

    // Act
    await handleAuthentication({
      backupDir: './test-backup',
      maxChats: null,
      headless: true,
      authStatePath: authStatePath,
    }, 5000); // 5s timeout for test

    // Assert
    expect(fs.existsSync(authStatePath)).toBe(true);
    const savedState = JSON.parse(fs.readFileSync(authStatePath, 'utf-8'));
    expect(savedState.cookies[0].name).toBe('session');
    
    expect(mockPage.goto).toHaveBeenCalledWith('https://chatgpt.com/');
    expect(mockContext.storageState).toHaveBeenCalled();
  });

  it('TC-01-05: Happy Path - Existing and valid session', async () => {
    // Arrange
    fs.writeFileSync(authStatePath, JSON.stringify({ cookies: [{ name: 'session', value: '123' }] }));
    
    mockPage.goto.mockResolvedValue(undefined);
    mockPage.url.mockReturnValue('https://chatgpt.com/');
    mockPage.evaluate.mockResolvedValue({ user: { name: 'Test User' } });

    // Act
    await handleAuthentication({
      backupDir: './test-backup',
      maxChats: null,
      headless: true,
      authStatePath: authStatePath,
    });

    // Assert
    expect(mockPage.evaluate).toHaveBeenCalled();
    expect(chromium.launch).toHaveBeenCalledTimes(1);
  });

  it('TC-01-06: Error Path - Expired session moves to interactive login', async () => {
    // Arrange
    fs.writeFileSync(authStatePath, JSON.stringify({ cookies: [] }));
    
    mockPage.goto.mockResolvedValue(undefined);
    
    let urlCallCount = 0;
    mockPage.url.mockImplementation(() => {
      urlCallCount++;
      // The first call is in validateSession (we return main url)
      if (urlCallCount === 1) {
        return 'https://chatgpt.com/';
      }
      // For interactive login, we start at login page and transition to main
      if (urlCallCount >= 4) {
        return 'https://chatgpt.com/';
      }
      return 'https://chatgpt.com/auth/login';
    });

    // First evaluation (session validation) returns null (unauthorized)
    // Second evaluation (interactive login) returns valid user session
    let evalCount = 0;
    mockPage.evaluate.mockImplementation(async () => {
      evalCount++;
      if (evalCount === 1) {
        return null;
      }
      return { user: { name: 'New Test User' } };
    });
    mockPage.isClosed.mockReturnValue(false);

    mockContext.storageState.mockImplementation(async (opts: any) => {
      fs.writeFileSync(opts.path, JSON.stringify({ cookies: [{ name: 'session', value: '456' }] }));
      return { cookies: [], origins: [] };
    });

    // Act
    await handleAuthentication({
      backupDir: './test-backup',
      maxChats: null,
      headless: true,
      authStatePath: authStatePath,
    }, 5000);

    // Assert
    // Should launch twice: first for validation (headless), second for interactive login (non-headless)
    expect(chromium.launch).toHaveBeenCalledTimes(2);
    expect(fs.existsSync(authStatePath)).toBe(true);
  });

  it('TC-01-07: Error Path - Interactive login closed by user', async () => {
    // Arrange
    mockPage.goto.mockResolvedValue(undefined);
    mockPage.url.mockReturnValue('https://chatgpt.com/auth/login');
    mockPage.evaluate.mockResolvedValue(null);
    mockPage.isClosed.mockReturnValue(true); // User closed browser immediately

    // Act & Assert
    await expect(
      runInteractiveLogin(authStatePath, 5000)
    ).rejects.toThrow('Bejelentkezés megszakítva a felhasználó által');
  });

  it('TC-01-08: Error Path - Interactive login timeout', async () => {
    // Arrange
    mockPage.goto.mockResolvedValue(undefined);
    mockPage.url.mockReturnValue('https://chatgpt.com/auth/login');
    mockPage.evaluate.mockResolvedValue(null);
    mockPage.isClosed.mockReturnValue(false);

    // Act & Assert
    await expect(
      runInteractiveLogin(authStatePath, 200) // very short timeout
    ).rejects.toThrow('Bejelentkezési időtúllépés');
  });
});
