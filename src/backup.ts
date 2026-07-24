import { Page } from 'playwright';
import { AuthConfig } from './auth.js';
import { fetchConversation, fetchConversationsPage } from './api-client.js';
import { convertToMarkdown } from './markdown-converter.js';
import { backupExistingChats, saveMarkdownChat } from './file-manager.js';

export interface BackupSummary {
  listed: number;
  saved: number;
  failed: number;
}

/**
 * Coordinates the personal chats export process, including pagination, delays, file saving, and error handling.
 */
export async function exportPersonalChats(config: AuthConfig, page: Page): Promise<BackupSummary> {
  // First, back up any existing markdown files to a timestamped folder
  await backupExistingChats(config.backupDir);

  let listed = 0;
  let saved = 0;
  let failed = 0;
  let offset = 0;
  const limit = 28;
  let finished = false;

  while (!finished) {
    let response;
    try {
      response = await fetchConversationsPage(page, offset, limit);
    } catch (err: any) {
      // Propagate authentication errors to trigger re-auth in the main CLI process
      if (
        err.message.includes('401') ||
        err.message.includes('403') ||
        err.message.includes('Unauthorized') ||
        err.message.includes('Forbidden')
      ) {
        throw err;
      }
      throw err;
    }

    const items = response.items || [];
    if (items.length === 0) {
      finished = true;
      break;
    }

    for (const item of items) {
      // Skip project-associated conversations (Snorlax) if any slipped through the API filter
      if (item.conversation_template_id && String(item.conversation_template_id).startsWith('g-p-')) {
        continue;
      }

      // Check if we reached the maximum chats limit
      if (config.maxChats !== null && saved + failed >= config.maxChats) {
        finished = true;
        break;
      }

      listed++;

      // Print in-place progress update
      const currentCount = saved + failed + 1;
      const progressTotal = config.maxChats !== null
        ? (response.total !== undefined ? Math.min(config.maxChats, response.total) : config.maxChats)
        : response.total;

      if (progressTotal !== undefined) {
        process.stdout.write(`\rSaving personal chats... ${currentCount}/${progressTotal}`);
      } else {
        process.stdout.write(`\rSaving personal chats... ${currentCount}`);
      }

      // Enforce a 1000ms delay between consecutive conversation fetches
      if (listed > 1) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      try {
        const chatJson = await fetchConversation(page, item.id, item.workspace_id);
        
        // Generate local save timestamp (YYYY-MM-DD HH:mm)
        const now = new Date();
        const localTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        
        const markdown = convertToMarkdown(chatJson, localTime);
        
        // Save the markdown file under index (saved + 1)
        await saveMarkdownChat(config.backupDir, saved + 1, item.title || 'Untitled', markdown);
        saved++;
      } catch (err: any) {
        // Propagate authentication errors immediately
        if (
          err.message.includes('401') ||
          err.message.includes('403') ||
          err.message.includes('Unauthorized') ||
          err.message.includes('Forbidden')
        ) {
          throw err;
        }

        // Log other errors and increment failure count, continuing execution
        console.error(`Failed to export conversation "${item.title || 'Untitled'}" (ID: ${item.id}): ${err.message}`);
        failed++;
      }
    }

    if (finished) {
      break;
    }

    offset += limit;

    // Stop if we reached the end of the total items
    if (response.total !== undefined) {
      if (listed >= response.total) {
        finished = true;
      }
    } else if (items.length < limit) {
      finished = true;
    }
  }

  // Print newline to clear the progress line
  if (listed > 0) {
    process.stdout.write('\n');
  }

  return { listed, saved, failed };
}
