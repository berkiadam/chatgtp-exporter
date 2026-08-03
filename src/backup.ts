import { Page } from 'playwright';
import { AuthConfig } from './auth.js';
import {
  fetchConversation,
  fetchConversationsPage,
  fetchProjectsPage,
  fetchProjectConversationsPage,
  fetchAttachmentDownloadUrl,
  fetchSandboxDownloadUrl,
  downloadAttachmentAsBase64
} from './api-client.js';
import { convertToMarkdown, sanitizeFilename } from './markdown-converter.js';
import {
  backupExistingChats,
  saveMarkdownChat,
  backupExistingProjects,
  saveProjectMarkdownChat,
  saveProjectDescription,
  getAttachmentPath,
  checkFileExists,
  saveAttachmentBinary
} from './file-manager.js';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Scans the attachment directory and returns a Set of filenames that already exist.
 */
function getExistingAttachmentFilenames(dirPath: string): Set<string> {
  const set = new Set<string>();
  if (fs.existsSync(dirPath)) {
    try {
      const files = fs.readdirSync(dirPath);
      for (const file of files) {
        set.add(file);
      }
    } catch {}
  }
  return set;
}

/**
 * Iterates over attachments, checks cache, fetches download URL, downloads base64 content, and saves to disk.
 */
async function processAttachments(
  page: Page,
  backupDir: string,
  projectFolder: string | undefined,
  attachments: Array<{ id: string; originalName: string; mimeType: string; filename: string; sandboxPath?: string; messageId?: string }>,
  workspaceId?: string,
  conversationId?: string
): Promise<void> {
  const isTest = typeof process !== 'undefined' && process.env.VITEST;
  
  for (const att of attachments) {
    const targetPath = getAttachmentPath(backupDir, projectFolder, att.filename);
    
    // Check if attachment already downloaded
    if (checkFileExists(targetPath)) {
      console.log(`\n[Skipped] Attachment already exists on disk: ${att.filename}`);
      continue;
    }
    
    console.log(`\nDownloading attachment: ${att.originalName} (${att.id})...`);
    
    // Download with retry mechanism (max 3 attempts, exponential backoff)
    const maxAttempts = 3;
    let success = false;
    let base64Data = '';
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // Fetch fresh download URL on each attempt in case it expired. Code-interpreter-generated
        // files (sandbox:/mnt/data/... links) have no plain file_id lookup - they need the
        // dedicated interpreter/download endpoint, keyed by message id + sandbox path instead.
        const downloadInfo = att.sandboxPath && att.messageId
          ? await fetchSandboxDownloadUrl(page, conversationId!, att.messageId, att.sandboxPath, workspaceId)
          : await fetchAttachmentDownloadUrl(page, att.id, workspaceId, conversationId);

        // Fetch raw binary content in base64
        // For project library files, downloadInfo.is_library_file is true and we use browser interception
        base64Data = await downloadAttachmentAsBase64(page, {
          download_url: downloadInfo.download_url,
          is_library_file: (downloadInfo as any).is_library_file,
          file_name: (downloadInfo as any).file_name || att.originalName,
          conversation_url: (downloadInfo as any).gizmo_id && conversationId
            ? `/g/${(downloadInfo as any).gizmo_id}/c/${conversationId}`
            : (downloadInfo as any).conversation_url
        });
        success = true;
        break;
      } catch (err: any) {
        // ChatGPT itself denies access to this file (confirmed: its own web UI can't load it
        // either) - retrying won't help, so skip straight to the next attachment.
        if (err.message && err.message.includes('403')) {
          console.warn(`\n[Forbidden] Attachment "${att.originalName}" download failed: ChatGPT denied access (403 Forbidden). Skipping, will not retry.`);
          break;
        }

        if (attempt === maxAttempts) {
          console.warn(`\n[Warning] Failed to download attachment "${att.originalName}" after ${maxAttempts} attempts: ${err.message}`);
          break;
        }

        // Exponential backoff delays: 2s, 4s, 8s (minimized to 1ms during Vitest integration runs)
        const backoffMs = isTest ? 1 : Math.pow(2, attempt) * 1000;
        console.log(`\nDownload failed. Retrying in ${backoffMs / 1000}s (Attempt ${attempt}/${maxAttempts})...`);
        await delayWithCountdown(backoffMs, 'Retry in: ');
      }
    }
    
    if (success && base64Data) {
      try {
        saveAttachmentBinary(targetPath, base64Data);
        console.log(`Attachment saved: ${att.filename}`);
      } catch (saveErr: any) {
        console.warn(`\n[Warning] Failed to save attachment to disk: ${saveErr.message}`);
      }
      
      // Jitter delay of 1-2 seconds between downloads (minimized to 1ms in Vitest)
      const jitterMs = isTest ? 1 : 1000 + Math.random() * 1000;
      await delayWithCountdown(jitterMs, 'Next download: ');
    }
  }
}

export interface BackupSummary {
  listed: number;
  saved: number;
  failed: number;
}

function getRandomDelayMs(): number {
  if (process.env.VITEST) return 0;
  // Pick randomly from [20, 25, 30, 35] seconds — ~2-3 requests/min, safely under ChatGPT Team rate limit
  const choices = [20, 25, 30, 35];
  const seconds = choices[Math.floor(Math.random() * choices.length)];
  return seconds * 1000;
}

async function delayWithCountdown(ms: number, messagePrefix = 'Next call: '): Promise<void> {
  if (ms <= 0) return;
  const seconds = Math.ceil(ms / 1000);
  for (let i = seconds; i > 0; i--) {
    process.stdout.write(`\r${messagePrefix}${i}s...   `);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  // Clear the countdown line
  process.stdout.write(`\r${' '.repeat(messagePrefix.length + 12)}\r`);
}

let globalBackoffDelayMs = 30000;

async function fetchConversationWithRetry(page: Page, id: string, workspaceId?: string, retries = 5): Promise<any> {
  let delayMs = globalBackoffDelayMs;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetchConversation(page, id, workspaceId);
      if (attempt === 1) {
        // Decay the global backoff delay slowly back to 30s if we succeed without hitting 429
        globalBackoffDelayMs = Math.max(30000, globalBackoffDelayMs - 5000);
      }
      return res;
    } catch (err: any) {
      if (err.message.includes('429') && attempt < retries) {
        // Increase the global backoff delay because the rate limiting is still active
        globalBackoffDelayMs = Math.min(300000, globalBackoffDelayMs * 2);
        console.log(`\nRate limit (429) hit. Waiting ${delayMs / 1000}s before retry (Attempt ${attempt}/${retries})...`);
        await delayWithCountdown(delayMs, 'Retry in: ');
        delayMs = Math.min(300000, delayMs * 2);
        continue;
      }
      throw err;
    }
  }
}

/**
 * Exports all workspace projects and their chats, returning a Set of saved conversation IDs.
 */
export async function exportProjects(config: AuthConfig, page: Page): Promise<Set<string>> {
  const savedProjectChatIds = new Set<string>();

  console.log('Starting projects export...');

  // Rotate existing projects directory if it exists
  await backupExistingProjects(config.backupDir);

  // Collect all projects
  const projects: Array<{ id: string; name: string; folder: string; instructions: string }> = [];
  const nameCounts: Record<string, number> = {};

  let hasMoreProjects = true;
  let projectsCursor: string | undefined = undefined;

  while (hasMoreProjects) {
    let response;
    try {
      response = await fetchProjectsPage(page, projectsCursor);
    } catch (err: any) {
      if (
        err.message.includes('422') ||
        err.message.includes('404') ||
        err.message.includes('400') ||
        err.message.includes('403') ||
        err.message.includes('Forbidden')
      ) {
        console.log(`\nA projektek lekérdezése nem támogatott ezen a fiókon (${err.message}). Feltételezzük, hogy egyéni (Personal) fiókról van szó. Projekt-export kihagyva.`);
        return savedProjectChatIds;
      }
      if (
        err.message.includes('401') ||
        err.message.includes('Unauthorized')
      ) {
        throw err;
      }
      console.error(`Nem sikerült a projektek lekérdezése (${err.message}). A hiányos listázás sértené a deduplikáció teljességét, ezért a script leáll.`);
      throw err;
    }

    const items = response.items || [];
    if (items.length === 0) {
      hasMoreProjects = false;
      break;
    }

    for (const item of items) {
      const gizmo = item.resource?.gizmo || item.gizmo?.gizmo || item.gizmo;
      const id = gizmo?.id || item.id;
      const name = gizmo?.display?.name || item.name || 'Untitled Project';
      const instructions = gizmo?.instructions || '';
      if (!id) continue;

      const normalized = sanitizeFilename(name)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

      projects.push({ id, name, folder: normalized, instructions });
      nameCounts[normalized] = (nameCounts[normalized] || 0) + 1;
    }

    projectsCursor = response.cursor;
    if (!projectsCursor) {
      hasMoreProjects = false;
    }
  }

  // Resolve naming conflicts
  const finalProjects = projects.map(p => {
    let folder = p.folder;
    if (nameCounts[p.folder] > 1) {
      folder = `${p.folder}-${p.id}`;
    }
    return { ...p, folder };
  });

  let projectsToProcess = finalProjects;
  if (process.env.EXPORT_TEST_LIMIT === 'true') {
    projectsToProcess = finalProjects.filter(p => p.name.toLowerCase().includes('rangerover'));
    console.log(`[TEST LIMIT] Filtering projects to only: ${projectsToProcess.map(p => p.name).join(', ')}`);
  }

  console.log(`Talált projektek száma: ${projectsToProcess.length}`);
  if (projectsToProcess.length > 0) {
    console.log('Projektek listája:');
    for (const project of projectsToProcess) {
      console.log(`  - ${project.name}`);
    }
  }

  // Export chats for each project
  for (let pIdx = 0; pIdx < projectsToProcess.length; pIdx++) {
    const project = projectsToProcess[pIdx];
    
    // Save project description if exists
    if (project.instructions && project.instructions.trim()) {
      await saveProjectDescription(config.backupDir, project.folder, project.instructions);
    }

    const conversations = [];
    let hasMoreConvs = true;
    let convCursor: string | undefined = undefined;
    let pageIndex = 0;

    if (pIdx > 0) {
      // Delay between projects
      const delay = getRandomDelayMs();
      if (delay > 0) {
        console.log(`\nWaiting ${delay / 1000}s before fetching next project...`);
        await delayWithCountdown(delay, 'Next project: ');
      }
    }

    while (hasMoreConvs) {
      if (pageIndex > 0) {
        // Delay between pagination pages within the same project
        const delay = getRandomDelayMs();
        if (delay > 0) {
          await delayWithCountdown(delay, 'Next page: ');
        }
      }
      let response;
      try {
        response = await fetchProjectConversationsPage(page, project.id, convCursor);
      } catch (err: any) {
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
      conversations.push(...items);
      convCursor = response.cursor;
      pageIndex++;
      if (!convCursor || items.length === 0) {
        hasMoreConvs = false;
      }
    }

    let conversationsToProcess = conversations;
    if (process.env.EXPORT_TEST_LIMIT === 'true') {
      const target = conversations.find(c => c.title && c.title.includes('Projekt indító dokumentumok'));
      conversationsToProcess = target ? [target] : conversations.slice(0, 1);
      console.log(`\n[TEST LIMIT] Filtering conversations to only: ${conversationsToProcess.map(c => c.title).join(', ')}`);
    }

    let savedInProject = 0;
    const total = conversationsToProcess.length;

    const projectAttachmentsDir = path.resolve(config.backupDir, 'projects', project.folder, 'attachments');
    const existingFilenames = getExistingAttachmentFilenames(projectAttachmentsDir);

    // Show the initial 0/N status line as soon as the project save begins,
    // even if the project has no conversations to save.
    process.stdout.write(`\rsaving project: ${project.name} 0/${total}`);

    for (let i = 0; i < total; i++) {
      const item = conversationsToProcess[i];
      if (i > 0) {
        const delay = getRandomDelayMs();
        if (delay > 0) {
          console.log(`\nWaiting ${delay / 1000}s before next request...`);
          await delayWithCountdown(delay, 'Next call: ');
        }
      }

      try {
        const chatJson = await fetchConversationWithRetry(page, item.id, item.workspace_id);
        const now = new Date();
        const localTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        const chatNumber = String(savedInProject + 1).padStart(3, '0');
        const { markdown, attachments } = convertToMarkdown(chatJson, localTime, chatNumber, existingFilenames, project.name);
        await saveProjectMarkdownChat(config.backupDir, project.folder, savedInProject + 1, item.title || 'Untitled', markdown);

        await processAttachments(page, config.backupDir, project.folder, attachments, item.workspace_id, item.id);

        savedProjectChatIds.add(item.id);
        savedInProject++;
      } catch (err: any) {
        if (
          err.message.includes('401') ||
          err.message.includes('403') ||
          err.message.includes('Unauthorized') ||
          err.message.includes('Forbidden')
        ) {
          throw err;
        }
        console.error(`\nFailed to export project conversation "${item.title || 'Untitled'}" (ID: ${item.id}): ${err.message}`);
      }

      process.stdout.write(`\rsaving project: ${project.name} ${i + 1}/${total}`);
    }

    process.stdout.write('\n');
  }

  return savedProjectChatIds;
}

/**
 * Coordinates the personal chats export process, including pagination, delays, file saving, and error handling.
 */
export async function exportPersonalChats(config: AuthConfig, page: Page, projectChatIds?: Set<string>): Promise<BackupSummary> {
  console.log('Starting personal chats export...');
  // First, back up any existing markdown files to a timestamped folder
  await backupExistingChats(config.backupDir);

  const personalAttachmentsDir = path.resolve(config.backupDir, 'chats', 'attachments');
  const existingFilenames = getExistingAttachmentFilenames(personalAttachmentsDir);

  let listed = 0;
  let saved = 0;
  let failed = 0;
  let offset = 0;
  let totalProcessed = 0;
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
    totalProcessed += items.length;

    for (const item of items) {
      // Skip project-associated conversations (Snorlax) if any slipped through the API filter
      if (item.conversation_template_id && String(item.conversation_template_id).startsWith('g-p-')) {
        continue;
      }

      if (projectChatIds && projectChatIds.has(item.id)) {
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

      // Enforce a random jitter delay between consecutive conversation fetches
      if (listed > 1) {
        const delay = getRandomDelayMs();
        if (delay > 0) {
          console.log(`\nWaiting ${delay / 1000}s before next request...`);
          await delayWithCountdown(delay, 'Next call: ');
        }
      }

      try {
        const chatJson = await fetchConversationWithRetry(page, item.id, item.workspace_id);
        
        // Generate local save timestamp (YYYY-MM-DD HH:mm)
        const now = new Date();
        const localTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        
        const chatNumber = String(saved + 1).padStart(3, '0');
        const { markdown, attachments } = convertToMarkdown(chatJson, localTime, chatNumber, existingFilenames);
        
        // Save the markdown file under index (saved + 1)
        await saveMarkdownChat(config.backupDir, saved + 1, item.title || 'Untitled', markdown);

        await processAttachments(page, config.backupDir, undefined, attachments, item.workspace_id, item.id);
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
      if (totalProcessed >= response.total) {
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
