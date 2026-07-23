import { describe, it, expect, afterEach } from 'vitest';
import { loadConfig } from '../../src/index.js';
import * as fs from 'fs';

describe('Configuration Loading', () => {
  const tempConfigPath = './temp-config.json';

  afterEach(() => {
    if (fs.existsSync(tempConfigPath)) {
      fs.unlinkSync(tempConfigPath);
    }
  });

  it('TC-01-01: should return default values if config file is missing', () => {
    // Act & Assert
    const config = loadConfig('non-existent-config.json');
    expect(config).toEqual({
      backupDir: './chatGTP-backup',
      maxChats: null,
      headless: true,
      authStatePath: './auth_state.json',
    });
  });

  it('TC-01-02: should throw an error if config file contains invalid JSON', () => {
    // Arrange
    fs.writeFileSync(tempConfigPath, '{ invalid json } } {');

    // Act & Assert
    expect(() => loadConfig(tempConfigPath)).toThrow();
  });
});
