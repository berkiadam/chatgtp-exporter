import * as fs from 'fs';
import { chromium, Browser, BrowserContext, Page } from 'playwright';

export interface AuthConfig {
  backupDir: string;
  maxChats: number | null;
  headless: boolean;
  authStatePath: string;
}

/**
 * Validates the existing session or runs interactive login if needed.
 */
export async function handleAuthentication(config: AuthConfig, timeoutMs?: number): Promise<void> {
  // Check if there is an active session
  const isValid = await validateSession(config.authStatePath, config.headless);
  if (isValid) {
    console.log('Érvényes munkamenet megtalálva.');
    return;
  }
  
  // Start interactive login if session is invalid or missing
  console.log('Munkamenet lejárt vagy nem létezik.');
  await runInteractiveLogin(config.authStatePath, timeoutMs);
}

/**
 * Verifies if the saved authentication state contains a valid ChatGPT session.
 */
export async function validateSession(authStatePath: string, headless: boolean): Promise<boolean> {
  // Fast path: if state file doesn't exist, session is definitely invalid
  if (!fs.existsSync(authStatePath)) {
    return false;
  }

  let browser;
  try {
    // Launch headless browser to validate session in the background with anti-bot settings
    browser = await chromium.launch({
      headless,
      args: ['--disable-blink-features=AutomationControlled'],
      ignoreDefaultArgs: ['--enable-automation']
    });
    const context = await browser.newContext({
      storageState: authStatePath,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
    });
    
    // Override navigator.webdriver to bypass basic bot check
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });

    const page = await context.newPage();
    
    // Navigate to chatgpt main page
    await page.goto('https://chatgpt.com/');
    
    // Evaluate session status using ChatGPT internal API endpoint
    const session = await page.evaluate(async () => {
      try {
        const res = await fetch('/api/auth/session');
        if (res.status === 200) {
          return await res.json();
        }
      } catch {}
      return null;
    });

    // If session contains valid user information, it is valid
    if (session && session.user) {
      return true;
    }
    return false;
  } catch (error) {
    console.warn('Warning during session validation:', error);
    return false;
  } finally {
    // Ensure browser resources are cleaned up to prevent leaks
    if (browser) {
      await browser.close();
    }
  }
}

/**
 * Launches a non-headless browser to allow the user to log in manually.
 */
export async function runInteractiveLogin(authStatePath: string, timeoutMs: number = 300000): Promise<void> {
  console.log('Interaktív bejelentkezés indítása... Kérjük, jelentkezzen be a megnyíló böngészőablakban.');
  
  // Interactive login must always be non-headless and use anti-bot settings
  const browser = await chromium.launch({
    headless: false,
    args: ['--disable-blink-features=AutomationControlled'],
    ignoreDefaultArgs: ['--enable-automation']
  });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
  });
  
  // Override navigator.webdriver to bypass basic bot check
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  const page = await context.newPage();

  try {
    await page.goto('https://chatgpt.com/');
    
    const checkIntervalMs = 1000;
    const endTime = Date.now() + timeoutMs;
    
    // Poll the browser status until login succeeds, page is closed, or timeout occurs
    while (Date.now() < endTime) {
      if (page.isClosed()) {
        throw new Error('Bejelentkezés megszakítva a felhasználó által');
      }
      
      const url = page.url();
      // If we are on chatgpt domain and not on login pages, check if session is active
      if (url.includes('chatgpt.com') && !url.includes('/auth/login') && !url.includes('/login')) {
        const session = await page.evaluate(async () => {
          try {
            const res = await fetch('/api/auth/session');
            if (res.status === 200) {
              return await res.json();
            }
          } catch {}
          return null;
        }).catch(() => null);

        // If session is active, save state and return
        if (session && session.user) {
          const waitMs = typeof process !== 'undefined' && process.env.VITEST ? 1 : 5000;
          if (waitMs > 1) {
            console.log(`Sikeres bejelentkezés észlelve. Várakozás a munkaterület adatok betöltésére (${waitMs / 1000} mp)...`);
          }
          await new Promise(resolve => setTimeout(resolve, waitMs));
          await context.storageState({ path: authStatePath });
          console.log(`Sikeres bejelentkezés! Munkamenet elmentve ide: ${authStatePath}`);
          return;
        }
      }
      
      // Wait for next check interval
      await new Promise(resolve => setTimeout(resolve, checkIntervalMs));
    }
    
    throw new Error('Bejelentkezési időtúllépés');
  } finally {
    // Ensure interactive browser is closed before returning/throwing
    await browser.close();
  }
}

/**
 * Launches an authenticated browser instance using the saved storage state.
 */
export async function launchAuthenticatedBrowser(config: AuthConfig): Promise<{ browser: Browser, context: BrowserContext, page: Page }> {
  // Launch Chromium browser with anti-bot settings
  const browser = await chromium.launch({
    headless: config.headless,
    args: ['--disable-blink-features=AutomationControlled'],
    ignoreDefaultArgs: ['--enable-automation']
  });

  try {
    const contextOptions: any = {
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
    };

    // Only load state if the authentication file actually exists
    if (fs.existsSync(config.authStatePath)) {
      contextOptions.storageState = config.authStatePath;
    }

    const context = await browser.newContext(contextOptions);

    // Override navigator.webdriver to bypass basic bot check
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });

    const page = await context.newPage();

    // Navigate to ChatGPT origin so that same-origin requests (such as API fetch) have correct context and cookies loaded
    await page.goto('https://chatgpt.com/');

    // Wait for the session and localStorage to populate (up to 5 seconds)
    const isTest = typeof process !== 'undefined' && process.env.VITEST;
    if (!isTest) {
      for (let i = 0; i < 10; i++) {
        const hasSession = await page.evaluate(async () => {
          try {
            const res = await fetch('/api/auth/session');
            if (res.status === 200) {
              const s = await res.json();
              const activeAccount = window.localStorage.getItem('_account');
              return !!s.user && !!activeAccount;
            }
          } catch {}
          return false;
        }).catch(() => false);
        if (hasSession) {
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    return { browser, context, page };
  } catch (error) {
    // Ensure browser resources are cleaned up if context/page initialization or navigation fails
    await browser.close();
    throw error;
  }
}


