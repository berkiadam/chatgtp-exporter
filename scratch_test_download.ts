import { chromium } from 'playwright';

async function main() {
  const authStatePath = './auth_state.json';
  const browser = await chromium.launch({ headless: true, args: ['--disable-blink-features=AutomationControlled'], ignoreDefaultArgs: ['--enable-automation'] });
  const context = await browser.newContext({ storageState: authStatePath, userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36' });
  await context.addInitScript(() => { Object.defineProperty(navigator, 'webdriver', { get: () => undefined }); });
  const page = await context.newPage();
  await page.goto('https://chatgpt.com/');

  const workspaceId = '236e8470-fe39-4a90-88bb-e47678c86a37';
  // file IDs from the failing conversation
  const fileIds = [
    'file_0000000079a48246b2e2d15f9a827bce', // original failing one
    'file_00000000380c71f4980690b291d8ece0', // from the HTML
    'file_00000000c94871f49bc99a7a2efbbfb9',
    'file_000000008a1872438cf0e649b9d2d4d2',
    'file_000000007f54722face27243a114a196', // the WORKING one (dacace31)
  ];

  const result = await page.evaluate(async ({ wsid, ids }) => {
    const res = await fetch('/api/auth/session');
    const s = await res.json();
    const token = s.accessToken;
    const headers = { 'Accept': 'application/json', 'Authorization': `Bearer ${token}`, 'ChatGPT-Account-ID': wsid };

    const results: any = {};
    for (const id of ids) {
      // Test the estuary/content endpoint directly
      const estuaryUrl = `/backend-api/estuary/content?id=${id}&p=fs&cid=1`;
      const r1 = await fetch(estuaryUrl, { headers });
      results[id] = {
        estuary_direct: { status: r1.status, type: r1.headers.get('content-type'), size: r1.headers.get('content-length') },
      };

      // Try to get a signed URL from some endpoint
      const r2 = await fetch(`/backend-api/files/${id}/download`, { headers });
      results[id].file_download = { status: r2.status, body: r2.status === 200 ? (await r2.json()) : await r2.text() };
    }
    return results;
  }, { wsid: workspaceId, ids: fileIds });

  console.log(JSON.stringify(result, null, 2));
  await browser.close();
}

main().catch(console.error);
