import * as fs from 'fs';
import { fileURLToPath } from 'url';
import { loadConfig } from '../src/index.js';
import { handleAuthentication, launchAuthenticatedBrowser } from '../src/auth.js';
import { fetchConversation, saveConversationJson } from '../src/api-client.js';

/**
 * Executes the full fetch and save flow for a given conversation ID.
 */
export async function runFetchProcess(conversationId: string): Promise<string> {
  if (!conversationId) {
    throw new Error('conversationId is required');
  }

  const config = loadConfig();
  
  // Verify/run authentication state
  await handleAuthentication(config);

  // Launch pre-authenticated browser session
  const { browser, page } = await launchAuthenticatedBrowser(config);

  try {
    // Fetch conversation JSON
    const data = await fetchConversation(page, conversationId);
    
    // Save conversation to backup folder
    const savedPath = await saveConversationJson(config.backupDir, conversationId, data);
    return savedPath;
  } finally {
    // Always clean up browser resources
    await browser.close();
  }
}

// Self-run execution support when called directly from terminal
try {
  const nodePath = process.argv[1] ? fs.realpathSync(process.argv[1]) : '';
  const currentPath = fileURLToPath(import.meta.url);
  if (nodePath === currentPath || (nodePath && currentPath.endsWith(nodePath))) {
    const conversationId = process.argv[2];
    if (!conversationId) {
      console.error('Hiba: Hiányzó conversationId. Használat: npx tsx temp/test-fetch.ts <conversationId>');
      process.exit(1);
    }
    
    runFetchProcess(conversationId)
      .then((savedPath) => {
        console.log(`Sikeres mentés: ${savedPath}`);
        process.exit(0);
      })
      .catch((err) => {
        console.error('Hiba a lekérdezés során:', err);
        process.exit(1);
      });
  }
} catch (e) {
  // Ignore error checking logic if not in standard Node context
}
