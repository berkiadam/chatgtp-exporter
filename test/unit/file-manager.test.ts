import { describe, it, expect, afterEach } from 'vitest';
import {
  backupExistingChats,
  saveMarkdownChat,
  backupExistingProjects,
  saveProjectMarkdownChat,
  saveAttachmentBinary,
  checkFileExists,
  getAttachmentPath,
  sanitizeAttachmentFilename
} from '../../src/file-manager.js';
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

  describe('backupExistingProjects & saveProjectMarkdownChat', () => {
    it('TC-04-01: should not create backup folder when projects directory is empty or does not exist', async () => {
      await backupExistingProjects(tempBackupDir);
      const projectsDir = path.join(tempBackupDir, 'projects');
      expect(fs.existsSync(projectsDir)).toBe(false);
    });

    it('TC-04-02: should backup existing project folders/files to projects/backup/<timestamp> but skip backup folder itself', async () => {
      const projectsDir = path.join(tempBackupDir, 'projects');
      const projectADir = path.join(projectsDir, 'project-a');
      const backupDir = path.join(projectsDir, 'backup');
      
      fs.mkdirSync(projectADir, { recursive: true });
      fs.mkdirSync(backupDir, { recursive: true });

      // Create some project files
      const file1 = path.join(projectADir, '001-chat.md');
      const file2 = path.join(projectsDir, 'root-file.md');
      fs.writeFileSync(file1, 'chat A content');
      fs.writeFileSync(file2, 'root file content');

      // Run backup
      await backupExistingProjects(tempBackupDir);

      // Original folders/files should be moved (not exist in original places)
      expect(fs.existsSync(projectADir)).toBe(false);
      expect(fs.existsSync(file2)).toBe(false);

      // Verify backup folder exists
      const backupContents = fs.readdirSync(backupDir);
      expect(backupContents.length).toBe(1); // One timestamp folder
      const timestampDir = path.join(backupDir, backupContents[0]);

      expect(fs.existsSync(path.join(timestampDir, 'project-a', '001-chat.md'))).toBe(true);
      expect(fs.existsSync(path.join(timestampDir, 'root-file.md'))).toBe(true);
      expect(fs.readFileSync(path.join(timestampDir, 'root-file.md'), 'utf8')).toBe('root file content');
    });

    it('TC-04-06: should save project chat under project folder with correct filename and index', async () => {
      const savedPath = await saveProjectMarkdownChat(tempBackupDir, 'Project A', 1, 'Pro Chat', 'Content of project chat');
      
      expect(savedPath).toContain(path.normalize('projects/Project A/001-pro-chat.md'));
      expect(fs.existsSync(savedPath)).toBe(true);
      expect(fs.readFileSync(savedPath, 'utf8')).toBe('Content of project chat');
    });
  });

  describe('Attachment download helpers (Cycle 05)', () => {
    it('TC-05-03: sanitizeAttachmentFilename should clean accents and forbidden chars', () => {
      expect(sanitizeAttachmentFilename('kép:2026/07?szép.png')).toBe('kep-2026-07-szep.png');
      expect(sanitizeAttachmentFilename('  my file:name!.txt ')).toBe('my-file-name-.txt');
      expect(sanitizeAttachmentFilename('')).toBe('untitled');
    });

    it('getAttachmentPath should construct paths for personal and project chats correctly', () => {
      const personalPath = getAttachmentPath(tempBackupDir, undefined, '001-photo.jpg');
      expect(personalPath).toBe(path.resolve(tempBackupDir, 'chats', 'attachments', '001-photo.jpg'));

      const projectPath = getAttachmentPath(tempBackupDir, 'Project-X', '002-doc.pdf');
      expect(projectPath).toBe(path.resolve(tempBackupDir, 'projects', 'Project-X', 'attachments', '002-doc.pdf'));
    });

    it('TC-05-05: checkFileExists & saveAttachmentBinary should write base64 binary and verify existence', () => {
      const targetPath = path.resolve(tempBackupDir, 'chats', 'attachments', 'test-image.png');
      expect(checkFileExists(targetPath)).toBe(false);

      // Base64 encoding of string "hello world binary"
      const base64Data = Buffer.from('hello world binary').toString('base64');
      saveAttachmentBinary(targetPath, base64Data);

      expect(checkFileExists(targetPath)).toBe(true);
      const savedContent = fs.readFileSync(targetPath, 'utf8');
      expect(savedContent).toBe('hello world binary');
    });
  });
});
