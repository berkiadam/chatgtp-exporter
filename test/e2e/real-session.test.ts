import { describe, it, expect, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { launchAuthenticatedBrowser } from '../../src/auth.js';
import { exportPersonalChats } from '../../src/backup.js';

describe('Real Session E2E Test', () => {
  const authStatePath = './auth_state.json';
  const tempBackupDir = './temp-backup-real-session';

  afterEach(() => {
    if (fs.existsSync(tempBackupDir)) {
      fs.rmSync(tempBackupDir, { recursive: true, force: true });
    }
  });

  it('TC-05-10: should verify real session state or output expiration message', async () => {
    if (!fs.existsSync(authStatePath)) {
      console.warn('Real session auth_state.json does not exist. Skipping real session test.');
      return;
    }

    const config = {
      backupDir: tempBackupDir,
      maxChats: 1, // Limit to 1 chat to check session validity quickly
      headless: true,
      authStatePath: authStatePath
    };

    let browserInfo;
    try {
      browserInfo = await launchAuthenticatedBrowser(config);
    } catch (err: any) {
      console.error('\n========================================');
      console.error('A munkamenet lejárt vagy érvénytelen!');
      console.error(err.message);
      console.error('========================================\n');
      throw new Error(`A munkamenet lejárt vagy érvénytelen: ${err.message}`);
    }

    const { browser, page } = browserInfo;

    try {
      // Fetch the last chat and check if the export completes
      const summary = await exportPersonalChats(config, page);
      console.log('Real session export summary:', summary);
      expect(summary.saved + summary.failed).toBeGreaterThanOrEqual(1);
    } catch (err: any) {
      if (
        err.message.includes('401') ||
        err.message.includes('403') ||
        err.message.includes('Unauthorized') ||
        err.message.includes('Forbidden')
      ) {
        console.error('\n========================================');
        console.error('A munkamenet lejárt vagy érvénytelen!');
        console.error(err.message);
        console.error('========================================\n');
        throw new Error(`A munkamenet lejárt vagy érvénytelen: ${err.message}`);
      }
      throw err;
    } finally {
      await browser.close();
    }
  }, 30000);
});
