import { Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

// Node-side session cache keyed by page instance to avoid repeated /api/auth/session calls
const sessionCache = new WeakMap<object, { accessToken: string; accountId: string }>();

async function getSession(page: Page): Promise<{ accessToken: string; accountId: string }> {
  if (sessionCache.has(page)) {
    return sessionCache.get(page)!;
  }
  const result = await page.evaluate(async () => {
    try {
      const res = await fetch('/api/auth/session');
      if (res.status === 200) {
        const s = await res.json();
        // Check for active workspace/account ID in localStorage, falling back to account.id
        const activeAccount = window.localStorage.getItem('_account');
        const cleanAccountId = activeAccount ? activeAccount.replace(/^"|"$/g, '') : '';
        return { accessToken: s.accessToken || '', accountId: cleanAccountId || s.account?.id || '' };
      }
    } catch {}
    return { accessToken: '', accountId: '' };
  });
  sessionCache.set(page, result);
  return result;
}

/**
 * Fetches conversation JSON from the ChatGPT internal API using the browser page context.
 */
export async function fetchConversation(page: Page, conversationId: string, workspaceId?: string): Promise<any> {
  const { accessToken, accountId } = await getSession(page);
  return await page.evaluate(async ({ id, wsId, token, acctId }) => {
    const headers: Record<string, string> = { 'Accept': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const targetAccountId = wsId || acctId;
    if (targetAccountId) headers['ChatGPT-Account-ID'] = targetAccountId;

    const url = `/backend-api/conversation/${id}`;
    const response = await fetch(url, { headers });
    if (response.status !== 200) {
      const statusMap: Record<number, string> = {
        400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
        404: 'Not Found', 500: 'Internal Server Error'
      };
      const statusText = statusMap[response.status] || response.statusText || '';
      const suffix = statusText ? ` ${statusText}` : '';
      throw new Error(`ChatGPT API error: ${response.status}${suffix}`);
    }
    return await response.json();
  }, { id: conversationId, wsId: workspaceId, token: accessToken, acctId: accountId });
}

/**
 * Saves the conversation JSON structure into the backup directory.
 */
export async function saveConversationJson(backupDir: string, conversationId: string, data: any): Promise<string> {
  const targetDir = path.resolve(backupDir, 'chats', 'workdir');
  
  // Recursively ensure destination directory exists
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  
  const targetFilePath = path.join(targetDir, `${conversationId}.json`);
  
  // Write formatted JSON to file
  fs.writeFileSync(targetFilePath, JSON.stringify(data, null, 2), 'utf8');
  
  return targetFilePath;
}

/**
 * Fetches a page of conversation summaries from the ChatGPT internal API using the browser page context.
 */
export async function fetchConversationsPage(page: Page, offset: number, limit: number): Promise<any> {
  const { accessToken, accountId } = await getSession(page);
  return await page.evaluate(async ({ offsetVal, limitVal, token, acctId }) => {
    const headers: Record<string, string> = { 'Accept': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (acctId) headers['ChatGPT-Account-ID'] = acctId;

    const url = `/backend-api/conversations?offset=${offsetVal}&limit=${limitVal}&order=updated&is_archived=false&is_starred=false&hide_snorlax=true`;
    const response = await fetch(url, { headers });
    if (response.status !== 200) {
      const statusMap: Record<number, string> = {
        400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
        404: 'Not Found', 500: 'Internal Server Error'
      };
      const statusText = statusMap[response.status] || response.statusText || '';
      const suffix = statusText ? ` ${statusText}` : '';
      throw new Error(`ChatGPT API error: ${response.status}${suffix}`);
    }
    return await response.json();
  }, { offsetVal: offset, limitVal: limit, token: accessToken, acctId: accountId });
}

/**
 * Fetches a page of workspace projects from the ChatGPT internal API using the browser page context.
 */
export async function fetchProjectsPage(page: Page, cursor?: string, workspaceId?: string): Promise<any> {
  const { accessToken, accountId } = await getSession(page);
  return await page.evaluate(async ({ cursorVal, wsId, token, acctId }) => {
    const headers: Record<string, string> = { 'Accept': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const targetAccountId = wsId || acctId;
    if (targetAccountId) headers['ChatGPT-Account-ID'] = targetAccountId;

    let url = `/backend-api/gizmos/snorlax/sidebar?owned_only=true&conversations_per_gizmo=0&limit=50`;
    if (cursorVal) url += `&cursor=${encodeURIComponent(cursorVal)}`;

    const response = await fetch(url, { headers });
    if (response.status !== 200) {
      const statusMap: Record<number, string> = {
        400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
        404: 'Not Found', 500: 'Internal Server Error'
      };
      const statusText = statusMap[response.status] || response.statusText || '';
      const suffix = statusText ? ` ${statusText}` : '';
      throw new Error(`ChatGPT API error: ${response.status}${suffix}`);
    }
    return await response.json();
  }, { cursorVal: cursor, wsId: workspaceId, token: accessToken, acctId: accountId });
}

/**
 * Fetches a page of conversations for a specific project from the ChatGPT internal API using the browser page context.
 */
export async function fetchProjectConversationsPage(page: Page, gizmoId: string, cursor?: string, workspaceId?: string): Promise<any> {
  const { accessToken, accountId } = await getSession(page);
  return await page.evaluate(async ({ gId, cursorVal, wsId, token, acctId }) => {
    const headers: Record<string, string> = { 'Accept': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const targetAccountId = wsId || acctId;
    if (targetAccountId) headers['ChatGPT-Account-ID'] = targetAccountId;

    let url = `/backend-api/gizmos/${encodeURIComponent(gId)}/conversations?limit=50&owned_only=true`;
    if (cursorVal) url += `&cursor=${encodeURIComponent(cursorVal)}`;

    const response = await fetch(url, { headers });
    if (response.status !== 200) {
      const statusMap: Record<number, string> = {
        400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden',
        404: 'Not Found', 500: 'Internal Server Error'
      };
      const statusText = statusMap[response.status] || response.statusText || '';
      const suffix = statusText ? ` ${statusText}` : '';
      throw new Error(`ChatGPT API error: ${response.status}${suffix}`);
    }
    return await response.json();
  }, { gId: gizmoId, cursorVal: cursor, wsId: workspaceId, token: accessToken, acctId: accountId });
}

/**
 * Fetches the attachment download URL and metadata from the ChatGPT internal API using the browser page context.
 */
export async function fetchAttachmentDownloadUrl(
  page: Page,
  fileId: string,
  workspaceId?: string
): Promise<{ download_url?: string; file_name?: string; mime_type?: string; is_library_file?: boolean; gizmo_id?: string; conversation_url?: string }> {
  const { accessToken, accountId } = await getSession(page);
  return await page.evaluate(async ({ id, wsId, token, acctId }) => {
    const headers: Record<string, string> = { 'Accept': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const targetAccountId = wsId || acctId;
    if (targetAccountId) headers['ChatGPT-Account-ID'] = targetAccountId;

    // Check /simple to detect project knowledge-base files (is_library_file: true).
    // Regular conversation uploads in a project also have gizmo_id but is_library_file is false,
    // and they work fine via the /files/download/ endpoint below.
    try {
      const libRes = await fetch(`/backend-api/files/${id}/simple`, { headers });
      if (libRes.ok) {
        const libData = await libRes.json();
        if (libData.is_library_file === true) {
          return {
            is_library_file: true,
            gizmo_id: libData.gizmo_id,
            file_name: libData.file_name || null,
            mime_type: libData.mime_type || null,
            conversation_url: `/g/${libData.gizmo_id}`
          };
        }
      }
    } catch {}

    const url = `/backend-api/files/download/${id}`;
    const response = await fetch(url, { headers });
    if (response.status !== 200) {
      throw new Error(`ChatGPT API error: ${response.status}`);
    }
    return await response.json();
  }, { id: fileId, wsId: workspaceId, token: accessToken, acctId: accountId });
}

/**
 * Downloads a binary file in the browser context and returns it encoded as a base64 string.
 */
export async function downloadAttachmentAsBase64(page: Page, data: { download_url?: string; is_library_file?: boolean; conversation_url?: string; file_name?: string }): Promise<string> {
  if (data.is_library_file && data.conversation_url) {
    const conversationUrl = new URL(data.conversation_url!, 'https://chatgpt.com').toString();

    // Strategy 1: Navigate to conversation page, wait for blob: img elements, extract via Canvas
    await page.goto(conversationUrl, { waitUntil: 'domcontentloaded' });

    // Also set up response interceptor for oaiusercontent as a secondary capture
    let resolveOai: ((buf: Buffer) => void) | null = null;
    const oaiPromise = new Promise<Buffer | null>(resolve => {
      resolveOai = resolve;
      setTimeout(() => resolve(null), 12000);
    });
    const oaiListener = async (response: any) => {
      const url: string = response.url();
      if (!url.includes('oaiusercontent.com')) return;
      try {
        const buf = await response.body();
        if (buf.length > 0 && resolveOai) { resolveOai(buf); }
      } catch {}
    };
    page.on('response', oaiListener);

    // Wait for the selector and scroll it into view to trigger lazy loading
    if (data.file_name) {
      try {
        const selector = `img[alt="${data.file_name}"], img[alt*="${data.file_name}"]`;
        const imgHandle = await page.waitForSelector(selector, { timeout: 10000 });
        if (imgHandle) {
          await imgHandle.scrollIntoViewIfNeeded();
        }
      } catch {}
    } else {
      try {
        await page.waitForSelector('img[src^="blob:"]', { timeout: 10000 });
      } catch {}
    }

    // Try canvas extraction from blob: img elements
    const canvasResult = await page.evaluate(async (targetFileName) => {
      const findTarget = (): HTMLImageElement | null => {
        if (targetFileName) {
          // Try exact match first
          let t = document.querySelector(`img[alt="${targetFileName}"]`) as HTMLImageElement;
          if (t) return t;
          // Try partial match next
          const imgs = Array.from(document.querySelectorAll('img')) as HTMLImageElement[];
          t = imgs.find(img => img.alt && img.alt.includes(targetFileName)) || null!;
          if (t) return t;
        }
        return null;
      };

      // Poll until the target image is fully loaded (up to 10 seconds)
      const startTime = Date.now();
      let target = findTarget();
      while (target && (!target.complete || target.naturalWidth === 0) && (Date.now() - startTime < 10000)) {
        await new Promise(r => setTimeout(r, 100));
        target = findTarget();
      }

      // Fallback: If no filename match found or it failed to load, query all blob: images and pick the largest completed one
      if (!target || !target.complete || target.naturalWidth === 0) {
        const imgs = Array.from(document.querySelectorAll('img[src^="blob:"]')) as HTMLImageElement[];
        const loaded = imgs.filter(img => img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
        if (loaded.length > 0) {
          target = loaded.reduce((prev, curr) =>
            (curr.naturalWidth * curr.naturalHeight > prev.naturalWidth * prev.naturalHeight) ? curr : prev
          );
        }
      }

      if (!target || !target.complete || target.naturalWidth === 0) return null;

      const canvas = document.createElement('canvas');
      canvas.width = target.naturalWidth;
      canvas.height = target.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      try {
        ctx.drawImage(target, 0, 0);
        const dataUrl = canvas.toDataURL('image/png');
        return dataUrl.split(',')[1] || null;
      } catch {
        // Cross-origin tainted canvas - try fetching the blob URL directly
        try {
          const blobResp = await fetch(target.src);
          const blob = await blobResp.blob();
          return await new Promise<string | null>(resolve => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = reader.result as string;
              resolve(result.includes(',') ? result.split(',')[1] : result);
            };
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          });
        } catch {
          return null;
        }
      }
    }, data.file_name || null);

    page.off('response', oaiListener);

    if (canvasResult) return canvasResult;

    // Strategy 2: Use oaiusercontent response that was captured during page load
    const oaiBuf = await oaiPromise;
    if (oaiBuf && oaiBuf.length > 0) return oaiBuf.toString('base64');

    throw new Error(`Could not capture library file image via DOM or network interception`);
  }


  return await page.evaluate(async (url: string) => {
    const response = await fetch(url);
    if (response.status !== 200) {
      throw new Error(`Failed to download file from url: ${response.status} ${response.statusText}`);
    }
    const blob = await response.blob();
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64data = reader.result as string;
        const commaIndex = base64data.indexOf(',');
        if (commaIndex !== -1) {
          resolve(base64data.slice(commaIndex + 1));
        } else {
          resolve(base64data);
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }, data.download_url!);
}
