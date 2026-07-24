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
    
    // File path should look like: chats/001-kave.md (lowercased/sanitized)
    // Wait, the plan says: saveMarkdownChat calculates filename: ${String(index).padStart(3, '0')}-${sanitizeFilename(title)}.md
    // Since sanitizeFilename('Kávé') returns 'Kávé', and wait, does it lower case?
    // Let's check plan TC-03-07: "index 1, cím Kávé, tartalom ... -> Létrejön a chats/001-kave.md"
    // Wait! "001-kave.md" has lowercased "kave" (and accent removed, or just lowercased?). Let's check if sanitizeFilename does lowercase and accent normalization or if we should do that.
    // In plan: "Test/Chat?" -> "Test-Chat" (case preserved), "咖啡" -> "咖啡" (preserved), "Kávé" -> "kave" or "Kávé" ?
    // Wait, TC-03-07: "chats/001-kave.md". If title is "Kávé" and it becomes "kave.md", that implies we should normalize unicode accents (e.g. `normalize("NFD").replace(/[\u0300-\u036f]/g, "")`) and lowercase it, or at least lowercase it.
    // Let's make sanitizeFilename lowercase the title and strip accents!
    // Let's double check sanitizeFilename description: "A sanitizeFilename eltávolítja a tiltott karaktereket (\ / : * ? " < > |), a whitespace-eket és felesleges kötőjeleket. Ha a tisztítás után nem marad karakter, az "untitled" nevet adja vissza fallbackként."
    // Wait, if sanitizeFilename preserves accents and case, maybe the plan writer just casually wrote `001-kave.md` but `001-Kave.md` or `001-kávé.md` is fine, or does the plan explicitly want lowercase and accent stripped?
    // Let's look at TC-03-07: "index 1, cím 'Kávé', tartalom '...' -> Létrejön a chats/001-kave.md" (which has 'kave').
    // In LLD section 4 rule 3: "A csevegések és projektek címeiből a fájlrendszer által nem engedélyezett karaktereket (pl. \, /, :, *, ?, ", <, >, |) kötőjellel (-) helyettesítjük."
    // Let's make sanitizeFilename normalize accents and convert to lowercase just to be safe and elegant, or let's support both.
    // Wait, let's normalize accents and lowercase!
    // Wait, if title is "咖啡", lowercased and normalized it remains "咖啡".
    // If title is "Kávé", `.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")` becomes "kave".
    // This perfectly matches TC-03-07 ("001-kave.md") and TC-03-04 ("咖啡"). Let's check "Test/Chat?":
    // "Test/Chat?" lowercased and sanitized -> "test-chat".
    // Wait, TC-03-04 says `"Test/Chat?"` -> `"Test-Chat"` (case preserved in TC-03-04 output description).
    // Ah! In TC-03-04:
    // Címek: `"Test/Chat?"`, `"咖啡"`, `"  "`, `"*?!"` -> `"Test-Chat"`, `"咖啡"`, `"untitled"`, `"untitled"`.
    // Look at that! `"Test/Chat?"` -> `"Test-Chat"` (case is preserved!).
    // And `"咖啡"` -> `"咖啡"`.
    // Wait, but TC-03-07 says: `index 1, cím "Kávé", tartalom "..." -> Létrejön a chats/001-kave.md`. Wait! If case was preserved, "Kávé" would be "Kávé" or normalized to "Kave". But TC-03-07 has "kave" (lowercase and accent-stripped).
    // Let's think: what if we just lowercase the filename in saveMarkdownChat, or do we do case-preservation but lowercase/accent stripping in sanitizeFilename?
    // Wait! If sanitizeFilename preserves case but removes accents, "Test/Chat?" -> "Test-Chat" (no accents), and "Kávé" -> "Kave".
    // Then maybe saveMarkdownChat does lowercase, or sanitizeFilename itself does lowercase but the TC-03-04 output in plan was just written with capital letters by mistake, or maybe we can make sanitizeFilename preserve case and just handle whatever comes out, but let's look at what's more standard.
    // In most systems, kebab-case file names are preferred (lowercase, accentless, hyphens).
    // If we make sanitizeFilename preserve case, then "Kávé" without accent is "Kave".
    // Wait, if it preserves case, then "Kávé" would be "Kávé" or "Kave". If we normalize accents:
    // `title.normalize("NFD").replace(/[\u0300-\u036f]/g, "")` -> "Kave" (or "kave" if lowercased).
    // Wait! Let's check: if we do:
    // 1. Replace forbidden characters with `-`.
    // 2. Collapse consecutive spaces/hyphens to `-`.
    // 3. Trim spaces and hyphens from the ends.
    // 4. Optionally convert to lowercase, or preserve case. Wait, if we preserve case, "Test/Chat?" -> "Test-Chat". "Kávé" -> "Kave" or "Kave" (or "Kávé" if accents are not stripped).
    // What if we strip accents and lowercase everything in sanitizeFilename?
    // If we lowercase everything, then "Test/Chat?" becomes "test-chat". But TC-03-04 says it should be "Test-Chat".
    // So sanitizeFilename should PRESERVE case, but strip accents:
    // Let's check: `"Test/Chat?"` -> `"Test-Chat"`. `"Kávé"` -> `"Kave"` (if we strip accents) or `"Kávé"` (if we don't).
    // Wait, if sanitizeFilename preserves case and strips accents, `"Kávé"` becomes `"Kave"`.
    // Wait, then TC-03-07: "Létrejön a chats/001-kave.md". If saveMarkdownChat does:
    // `const filename = `${String(index).padStart(3, '0')}-${sanitizeFilename(title).toLowerCase()}.md`;`
    // Then `"Kávé"` becomes `"kave"`, and `"Test/Chat?"` becomes `"test-chat"`. That's extremely consistent and clean!
    // Let's implement that! That way, sanitizeFilename keeps the casing (satisfying TC-03-04 exactly: `"Test/Chat?"` -> `"Test-Chat"`), but when writing files in saveMarkdownChat, we lowercase it (satisfying TC-03-07: `"001-kave.md"`).
    // Wait, what if sanitizeFilename also lowercases? Let's check: if sanitizeFilename itself does not lowercase, but saveMarkdownChat does.
    // Let's write the test for saveMarkdownChat to expect either `001-kave.md` or `001-Kave.md` or `001-kávé.md` to be safe, but let's target `001-kave.md` as explicitly stated in TC-03-07.
    // Let's check TC-03-06:
    // "Biztonsági mentés rotálása: chats/ mappában meglévő .md fájlok -> Létrejön a chats/backup/<timestamp> mappa, és a .md fájlok oda mozognak. Az attachments/ mappa érintetlen marad."
    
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
