import * as fs from 'fs';
import * as path from 'path';
import { sanitizeFilename } from './markdown-converter.js';

/**
 * Generates a local timestamp string in YYYY-MM-DD_HH-mm-ss format.
 */
function getLocalTimestamp(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}_${hours}-${minutes}-${seconds}`;
}

/**
 * Backs up existing markdown files in the backup directory's chats root to a timestamped subfolder.
 */
export async function backupExistingChats(backupDir: string): Promise<void> {
  const chatsDir = path.resolve(backupDir, 'chats');
  if (!fs.existsSync(chatsDir)) {
    return;
  }
  
  // List all files in the chats directory root
  const files = fs.readdirSync(chatsDir);
  const mdFiles = files.filter(file => {
    const filePath = path.join(chatsDir, file);
    return fs.statSync(filePath).isFile() && file.endsWith('.md');
  });
  
  // If no markdown files exist, skip backup
  if (mdFiles.length === 0) {
    return;
  }
  
  // Create timestamped backup directory under chats/backup/
  const timestamp = getLocalTimestamp();
  const backupPath = path.join(chatsDir, 'backup', timestamp);
  fs.mkdirSync(backupPath, { recursive: true });
  
  // Move all markdown files from chats/ root to chats/backup/timestamp/
  for (const file of mdFiles) {
    const srcPath = path.join(chatsDir, file);
    const destPath = path.join(backupPath, file);
    fs.renameSync(srcPath, destPath);
  }
}

/**
 * Saves a formatted markdown chat file under the backup directory's chats folder.
 */
export async function saveMarkdownChat(backupDir: string, index: number, title: string, content: string): Promise<string> {
  const chatsDir = path.resolve(backupDir, 'chats');
  
  // Ensure the destination chats directory exists
  if (!fs.existsSync(chatsDir)) {
    fs.mkdirSync(chatsDir, { recursive: true });
  }
  
  // Normalize title: sanitize, lowercase, and remove accents
  const baseName = sanitizeFilename(title)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  
  const filename = `${String(index).padStart(3, '0')}-${baseName}.md`;
  const targetPath = path.join(chatsDir, filename);
  
  // Write the markdown content to the file
  fs.writeFileSync(targetPath, content, 'utf8');

  return targetPath;
}

/**
 * Sanitizes an attachment filename by removing accents, replacing forbidden characters, and trimming.
 */
export function sanitizeAttachmentFilename(name: string): string {
  if (!name) return 'untitled';
  // Remove diacritical marks (accents)
  const normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Replace OS forbidden characters with hyphens
  let sanitized = normalized.replace(/[\\/:*?"<>|!]/g, '-');
  // Collapse spaces and multiple hyphens
  sanitized = sanitized.replace(/[\s-]+/g, '-');
  // Trim hyphens from both ends
  sanitized = sanitized.replace(/^[-]+|[-]+$/g, '');
  return sanitized || 'untitled';
}

/**
 * Constructs the absolute path for storing an attachment.
 */
export function getAttachmentPath(backupDir: string, projectFolder: string | undefined, filename: string): string {
  if (projectFolder) {
    return path.resolve(backupDir, 'projects', projectFolder, 'attachments', filename);
  } else {
    return path.resolve(backupDir, 'chats', 'attachments', filename);
  }
}

/**
 * Checks if a file exists on the filesystem.
 */
export function checkFileExists(filePath: string): boolean {
  return fs.existsSync(filePath);
}

/**
 * Saves binary base64 data to a file on disk, creating directories as needed.
 */
export function saveAttachmentBinary(targetPath: string, base64Data: string): void {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  // Decode base64 string to binary buffer
  const buffer = Buffer.from(base64Data, 'base64');
  fs.writeFileSync(targetPath, buffer);
}

/**
 * Backs up existing folders/files in the projects directory to projects/backup/timestamp/
 */
export async function backupExistingProjects(backupDir: string): Promise<void> {
  const projectsDir = path.resolve(backupDir, 'projects');
  if (!fs.existsSync(projectsDir)) {
    return;
  }

  const items = fs.readdirSync(projectsDir);
  const itemsToMove = items.filter(item => item !== 'backup');
  if (itemsToMove.length === 0) {
    return;
  }

  const timestamp = getLocalTimestamp();
  const backupPath = path.join(projectsDir, 'backup', timestamp);
  fs.mkdirSync(backupPath, { recursive: true });

  for (const item of itemsToMove) {
    const srcPath = path.join(projectsDir, item);
    const destPath = path.join(backupPath, item);
    fs.renameSync(srcPath, destPath);
  }
}

/**
 * Saves a formatted markdown chat file under the projects/{projectFolder} directory.
 */
export async function saveProjectMarkdownChat(
  backupDir: string,
  projectFolder: string,
  index: number,
  title: string,
  content: string
): Promise<string> {
  const projectDir = path.resolve(backupDir, 'projects', projectFolder);

  if (!fs.existsSync(projectDir)) {
    fs.mkdirSync(projectDir, { recursive: true });
  }

  const baseName = sanitizeFilename(title)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  const filename = `${String(index).padStart(3, '0')}-${baseName}.md`;
  const targetPath = path.join(projectDir, filename);

  fs.writeFileSync(targetPath, content, 'utf8');

  return targetPath;
}

/**
 * Saves a project description markdown file under the projects/{projectFolder} directory.
 */
export async function saveProjectDescription(
  backupDir: string,
  projectFolder: string,
  content: string
): Promise<string> {
  const projectDir = path.resolve(backupDir, 'projects', projectFolder);

  if (!fs.existsSync(projectDir)) {
    fs.mkdirSync(projectDir, { recursive: true });
  }

  const filename = '000-project-description.md';
  const targetPath = path.join(projectDir, filename);

  fs.writeFileSync(targetPath, content, 'utf8');

  return targetPath;
}


