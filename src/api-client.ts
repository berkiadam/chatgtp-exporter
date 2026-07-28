import { Page } from 'playwright';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Fetches conversation JSON from the ChatGPT internal API using the browser page context.
 */
export async function fetchConversation(page: Page, conversationId: string, workspaceId?: string): Promise<any> {
  // Execute the API fetch inside browser context to utilize current authenticated session cookies and headers
  return await page.evaluate(async ({ id, wsId }) => {
    // Retrieve session to get the accessToken and accountId
    let accessToken = '';
    let accountId = '';
    
    try {
      const sessionRes = await fetch('/api/auth/session');
      if (sessionRes.status === 200) {
        const session = await sessionRes.json();
        accessToken = session.accessToken || '';
        accountId = session.account?.id || '';
      }
    } catch (e) {
      console.warn('Failed to retrieve session info:', e);
    }

    const headers: Record<string, string> = {
      'Accept': 'application/json',
    };

    // Inject Bearer authorization token if available
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    // Inject Team/Workspace Account ID if available to avoid 404/access issues
    const targetAccountId = wsId || accountId;
    if (targetAccountId) {
      headers['ChatGPT-Account-ID'] = targetAccountId;
    }

    const url = `/backend-api/conversation/${id}`;
    const response = await fetch(url, { headers });
    
    if (response.status !== 200) {
      const statusMap: Record<number, string> = {
        400: 'Bad Request',
        401: 'Unauthorized',
        403: 'Forbidden',
        404: 'Not Found',
        500: 'Internal Server Error'
      };
      const statusText = statusMap[response.status] || response.statusText || '';
      const suffix = statusText ? ` ${statusText}` : '';
      throw new Error(`ChatGPT API error: ${response.status}${suffix}`);
    }
    return await response.json();
  }, { id: conversationId, wsId: workspaceId });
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
  return await page.evaluate(async ({ offsetVal, limitVal }) => {
    // Retrieve session to get the accessToken and accountId
    let accessToken = '';
    let accountId = '';
    
    try {
      const sessionRes = await fetch('/api/auth/session');
      if (sessionRes.status === 200) {
        const session = await sessionRes.json();
        accessToken = session.accessToken || '';
        accountId = session.account?.id || '';
      }
    } catch (e) {
      console.warn('Failed to retrieve session info:', e);
    }

    const headers: Record<string, string> = {
      'Accept': 'application/json',
    };

    // Inject Bearer authorization token if available
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    // Inject Team/Workspace Account ID if available to avoid 404/access issues
    if (accountId) {
      headers['ChatGPT-Account-ID'] = accountId;
    }

    const url = `/backend-api/conversations?offset=${offsetVal}&limit=${limitVal}&order=updated&is_archived=false&is_starred=false&hide_snorlax=true`;
    const response = await fetch(url, { headers });
    
    if (response.status !== 200) {
      const statusMap: Record<number, string> = {
        400: 'Bad Request',
        401: 'Unauthorized',
        403: 'Forbidden',
        404: 'Not Found',
        500: 'Internal Server Error'
      };
      const statusText = statusMap[response.status] || response.statusText || '';
      const suffix = statusText ? ` ${statusText}` : '';
      throw new Error(`ChatGPT API error: ${response.status}${suffix}`);
    }
    return await response.json();
  }, { offsetVal: offset, limitVal: limit });
}

/**
 * Fetches a page of workspace projects from the ChatGPT internal API using the browser page context.
 */
export async function fetchProjectsPage(page: Page, cursor?: string, workspaceId?: string): Promise<any> {
  return await page.evaluate(async ({ cursorVal, wsId }) => {
    let accessToken = '';
    let accountId = '';
    
    try {
      const sessionRes = await fetch('/api/auth/session');
      if (sessionRes.status === 200) {
        const session = await sessionRes.json();
        accessToken = session.accessToken || '';
        accountId = session.account?.id || '';
      }
    } catch (e) {
      console.warn('Failed to retrieve session info:', e);
    }

    const headers: Record<string, string> = {
      'Accept': 'application/json',
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const targetAccountId = wsId || accountId;
    if (targetAccountId) {
      headers['ChatGPT-Account-ID'] = targetAccountId;
    }

    let url = `/backend-api/gizmos/snorlax/sidebar?owned_only=false&conversations_per_gizmo=0&limit=50`;
    if (cursorVal) {
      url += `&cursor=${encodeURIComponent(cursorVal)}`;
    }

    const response = await fetch(url, { headers });
    
    if (response.status !== 200) {
      const statusMap: Record<number, string> = {
        400: 'Bad Request',
        401: 'Unauthorized',
        403: 'Forbidden',
        404: 'Not Found',
        500: 'Internal Server Error'
      };
      const statusText = statusMap[response.status] || response.statusText || '';
      const suffix = statusText ? ` ${statusText}` : '';
      throw new Error(`ChatGPT API error: ${response.status}${suffix}`);
    }
    return await response.json();
  }, { cursorVal: cursor, wsId: workspaceId });
}

/**
 * Fetches a page of conversations for a specific project from the ChatGPT internal API using the browser page context.
 */
export async function fetchProjectConversationsPage(page: Page, gizmoId: string, cursor?: string, workspaceId?: string): Promise<any> {
  return await page.evaluate(async ({ gId, cursorVal, wsId }) => {
    let accessToken = '';
    let accountId = '';
    
    try {
      const sessionRes = await fetch('/api/auth/session');
      if (sessionRes.status === 200) {
        const session = await sessionRes.json();
        accessToken = session.accessToken || '';
        accountId = session.account?.id || '';
      }
    } catch (e) {
      console.warn('Failed to retrieve session info:', e);
    }

    const headers: Record<string, string> = {
      'Accept': 'application/json',
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const targetAccountId = wsId || accountId;
    if (targetAccountId) {
      headers['ChatGPT-Account-ID'] = targetAccountId;
    }

    let url = `/backend-api/gizmos/${encodeURIComponent(gId)}/conversations?limit=50&owned_only=false`;
    if (cursorVal) {
      url += `&cursor=${encodeURIComponent(cursorVal)}`;
    }

    const response = await fetch(url, { headers });
    
    if (response.status !== 200) {
      const statusMap: Record<number, string> = {
        400: 'Bad Request',
        401: 'Unauthorized',
        403: 'Forbidden',
        404: 'Not Found',
        500: 'Internal Server Error'
      };
      const statusText = statusMap[response.status] || response.statusText || '';
      const suffix = statusText ? ` ${statusText}` : '';
      throw new Error(`ChatGPT API error: ${response.status}${suffix}`);
    }
    return await response.json();
  }, { gId: gizmoId, cursorVal: cursor, wsId: workspaceId });
}


