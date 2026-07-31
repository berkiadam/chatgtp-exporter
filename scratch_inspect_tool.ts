import { chromium } from 'playwright';

async function main() {
  const authStatePath = './auth_state.json';
  const browser = await chromium.launch({ headless: true, args: ['--disable-blink-features=AutomationControlled'], ignoreDefaultArgs: ['--enable-automation'] });
  const context = await browser.newContext({ storageState: authStatePath, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36' });
  await context.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => undefined }); });
  const page = await context.newPage();
  await page.goto('https://chatgpt.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });

  const convId = '6a60dda5-b168-83eb-8c4e-29be452e79f9';
  const workspaceId = '236e8470-fe39-4a90-88bb-e47678c86a37';

  const result = await page.evaluate(async ({ convId, wsid }) => {
    const s = await (await fetch('/api/auth/session')).json();
    const token = s.accessToken;
    const headers: any = { 'Accept': 'application/json', 'Authorization': `Bearer ${token}`, 'ChatGPT-Account-ID': wsid };
    const convRes = await fetch(`/backend-api/conversation/${convId}`, { headers });
    const convJson = await convRes.json();
    // find the target assistant message node, then look at its parent chain for tool/code messages
    const targetId = '0f009c40-4058-4844-b204-519a430028c5';
    const targetNode = convJson.mapping[targetId];
    const parentId = targetNode?.parent;
    const parentNode = parentId ? convJson.mapping[parentId] : null;
    // also scan siblings/parent's parent
    const grandParentId = parentNode?.parent;
    const grandParentNode = grandParentId ? convJson.mapping[grandParentId] : null;
    return {
      targetNode,
      parentNode,
      grandParentNode
    };
  }, { convId, wsid: workspaceId });

  console.log(JSON.stringify(result, null, 2));
  await browser.close();
}
main().catch(e => { console.error('ERR', e); process.exit(1); });
