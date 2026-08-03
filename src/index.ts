import * as fs from 'fs';
import { handleAuthentication, AuthConfig, launchAuthenticatedBrowser } from './auth.js';
import { exportPersonalChats, exportProjects } from './backup.js';

export function loadConfig(configPath: string = 'config.json'): AuthConfig {
  const defaults: AuthConfig = {
    backupDir: './chatGTP-backup',
    maxChats: null,
    headless: true,
    authStatePath: './auth_state.json',
  };

  if (!fs.existsSync(configPath)) {
    return defaults;
  }

  try {
    const content = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(content);
    return {
      ...defaults,
      ...parsed,
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to load or parse configuration: ${message}`);
  }
}

export async function main() {
  try {
    const configPath = process.argv[2] || 'config.json';
    const config = loadConfig(configPath);
    console.log(`Loaded configuration. Headless: ${config.headless}, AuthState: ${config.authStatePath}`);
    
    let success = false;
    while (!success) {
      await handleAuthentication(config);
      const { browser, page } = await launchAuthenticatedBrowser(config);
      
      try {
        const projectChatIds = await exportProjects(config, page);
        if (process.env.EXPORT_TEST_LIMIT === 'true') {
          console.log('[TEST LIMIT] EXPORT_TEST_LIMIT is active. Skipping personal chats export.');
        } else {
          const summary = await exportPersonalChats(config, page, projectChatIds);
          console.log(`Mentett chatek száma: ${summary.saved}`);
          console.log(`Sikertelen chatek száma: ${summary.failed}`);
          console.log(`Összesen listázott chatek száma: ${summary.listed}`);
        }
        success = true;
      } catch (err: any) {
        // If an authentication error occurs (401/403), remove session and retry
        if (
          err.message.includes('401') ||
          err.message.includes('403') ||
          err.message.includes('Unauthorized') ||
          err.message.includes('Forbidden')
        ) {
          console.log('Munkamenet lejárt (401/403). Munkamenet törlése és újrahitelesítés indítása...');
          if (fs.existsSync(config.authStatePath)) {
            fs.unlinkSync(config.authStatePath);
          }
          await browser.close();
          continue;
        } else {
          await browser.close();
          throw err;
        }
      } finally {
        try {
          await browser.close();
        } catch {
          // Ignore error if browser is already closed
        }
      }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}`);
    process.exit(1);
  }
}

if (!process.env.VITEST) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

