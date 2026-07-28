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

