# ChatGPT Exporter

A Node.js command-line application to automate the structured backup of your ChatGPT conversations and projects.

## Features

- **Session Management**: Detects existing sessions, reuse browser tokens, and logs in automatically.
- **Interactive Login**: Falls back to interactive browser window if the session has expired or is missing.
- **Personal Chat Export**: Fetches all active personal chats, sanitizes filenames, and converts them to formatted Markdown files with YAML frontmatter.
- **Project Export**: Downloads Team workspace projects, organizes chats into project directories, downloads attachments (images, PDFs, documents) with relative Markdown links, and exports project instructions/descriptions to a `000-project-description.md` file in each project root.
- **Backup Rotation**: Automatically archives previous exports to a timestamped backup directory to prevent data loss.
- **Customizable configuration**: Configure backup directories and limits via a simple configuration file.

## Installation

1. Install dependencies:
   ```bash
   npm install
   ```
2. Download Chromium browser for Playwright:
   ```bash
   npx playwright install chromium
   ```

## Configuration

Settings are managed in `config.json` at the root directory:

```json
{
  "backupDir": "./chatGTP-backup",
  "maxChats": null,
  "headless": true,
  "authStatePath": "./auth_state.json"
}
```

- `backupDir`: Directory path where chat exports will be stored.
- `maxChats`: Maximum number of chats to backup (set to `null` for unlimited).
- `headless`: Run browser in headless mode for background validation.
- `authStatePath`: Path to save/load browser session state.

## Usage

Start the exporter:
```bash
npm start
```

## Running Tests

Run all unit and E2E tests:
```bash
npm test
```

Verify TypeScript types:
```bash
npm run typecheck
```
