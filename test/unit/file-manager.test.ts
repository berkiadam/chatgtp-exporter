import { describe, it, expect, afterEach } from 'vitest';
import { backupExistingChats, saveMarkdownChat } from '../../src/file-manager.js';
import * as fs from 'fs';
import * as path from 'path';

describe('File Manager Unit Tests', () => {
  const tempBackupDir = './temp-backup-file-manager-test';

  afterEach(() => {
    if (fs.existsSync(tempBackupDir)) {
      fs.rmSync(tempBackupDir, { recursive: true, force: true });
    }
  });

  it('TC-03-07: should save chat with zero-padded index, sanitized title, and correct content', async () => {
    const savedPath = await saveMarkdownChat(tempBackupDir, 1, 'Kávé', 'Chat content about coffee');
    
    // A mentett fájlnév kisbetűs és ékezetmentes: "Kávé" -> "kave".
    expect(savedPath).toContain(path.normalize('chats/001-kave.md'));
    expect(fs.existsSync(savedPath)).toBe(true);
    expect(fs.readFileSync(savedPath, 'utf8')).toBe('Chat content about coffee');
  });

  it('TC-03-06: should backup existing markdown files in chats/ root to a timestamped backup directory', async () => {
    const chatsDir = path.join(tempBackupDir, 'chats');
    const attachmentsDir = path.join(chatsDir, 'attachments');
    const backupBaseDir = path.join(chatsDir, 'backup');

    fs.mkdirSync(attachmentsDir, { recursive: true });

    // Create some existing markdown files
    const file1 = path.join(chatsDir, '001-old-chat.md');
    const file2 = path.join(chatsDir, '002-other-chat.md');
    fs.writeFileSync(file1, 'old content 1');
    fs.writeFileSync(file2, 'old content 2');

    // Create an attachment to verify it remains untouched
    const attachmentFile = path.join(attachmentsDir, 'photo.png');
    fs.writeFileSync(attachmentFile, 'image data');

    // Run backup
    await backupExistingChats(tempBackupDir);

    // Original markdown files should be moved (not exist in chats/ root anymore)
    expect(fs.existsSync(file1)).toBe(false);
    expect(fs.existsSync(file2)).toBe(false);

    // Attachment should still be there
    expect(fs.existsSync(attachmentFile)).toBe(true);
    expect(fs.readFileSync(attachmentFile, 'utf8')).toBe('image data');

    // Verify backup folder was created
    const backupContents = fs.readdirSync(backupBaseDir);
    expect(backupContents.length).toBe(1); // One timestamp folder
    const timestampDir = path.join(backupBaseDir, backupContents[0]);
    
    // Check that files were moved to the timestamp directory
    expect(fs.existsSync(path.join(timestampDir, '001-old-chat.md'))).toBe(true);
    expect(fs.existsSync(path.join(timestampDir, '002-other-chat.md'))).toBe(true);
    expect(fs.readFileSync(path.join(timestampDir, '001-old-chat.md'), 'utf8')).toBe('old content 1');
  });
});
