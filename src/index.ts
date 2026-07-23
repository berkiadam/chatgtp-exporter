import * as fs from 'fs';
import { handleAuthentication, AuthConfig } from './auth.js';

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

async function main() {
  try {
    const config = loadConfig();
    console.log(`Loaded configuration. Headless: ${config.headless}, AuthState: ${config.authStatePath}`);
    await handleAuthentication(config);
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
