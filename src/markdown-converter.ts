/**
 * Sanitizes a title string into a safe filename by removing forbidden characters and spaces.
 */
export function sanitizeFilename(title: string): string {
  if (!title) return 'untitled';
  
  // Replace file system forbidden characters with hyphens
  let sanitized = title.replace(/[\\/:*?"<>|!]/g, '-');
  
  // Collapse multiple spaces and hyphens into a single hyphen
  sanitized = sanitized.replace(/[\s-]+/g, '-');
  
  // Trim spaces and hyphens from both ends
  sanitized = sanitized.replace(/^[-]+|[-]+$/g, '');
  
  return sanitized || 'untitled';
}

/**
 * Converts ChatGPT conversation JSON into a formatted Markdown string containing active branch messages.
 */
const mimeToExt: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'text/plain': '.txt',
  'text/markdown': '.md',
  'text/html': '.html',
  'application/json': '.json',
};

function getExtensionFromMime(mimeType?: string): string {
  if (!mimeType) return '.bin';
  const known = mimeToExt[mimeType.toLowerCase()];
  if (known) return known;
  const parts = mimeType.split('/');
  if (parts.length === 2 && parts[1]) {
    return `.${parts[1].split(';')[0].split('+')[0]}`;
  }
  return '.bin';
}

function sanitizeAttachmentFilename(name: string): string {
  if (!name) return 'untitled';
  let normalized = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let sanitized = normalized.replace(/[\\/:*?"<>|!]/g, '-');
  sanitized = sanitized.replace(/[\s-]+/g, '-');
  sanitized = sanitized.replace(/^[-]+|[-]+$/g, '');
  return sanitized || 'untitled';
}

const globalFilenameToIdMap = new Map<string, string>();

/**
 * Converts ChatGPT conversation JSON into a formatted Markdown string containing active branch messages.
 */
export function convertToMarkdown(
  conversationJson: any,
  localSaveTime: string,
  chatNumber: string,
  existingFilenames: Set<string>,
  projectName?: string
): { markdown: string; attachments: Array<{ id: string; originalName: string; mimeType: string; filename: string; sandboxPath?: string; messageId?: string }> } {
  const mapping = conversationJson.mapping || {};
  const current_node = conversationJson.current_node;
  
  // Traverse from current_node leaf back to root parent to get the active branch
  const pathNodes = [];
  let currentNodeId = current_node;
  while (currentNodeId && mapping[currentNodeId]) {
    const node = mapping[currentNodeId];
    pathNodes.push(node);
    currentNodeId = node.parent;
  }
  
  // Reverse the path to process messages in chronological order (root to leaf)
  pathNodes.reverse();
  
  // Filter for nodes that are user or assistant messages. Tool-role nodes are normally internal
  // (code execution, browsing, file-search chatter) and should stay hidden, but image generation
  // results (e.g. DALL-E) are also delivered as tool-role messages carrying an image_asset_pointer
  // part - without this carve-out those generated images are silently dropped from the export
  // entirely (not even as a placeholder), even though they render normally in the ChatGPT UI.
  const chatNodes = pathNodes.filter(node => {
    const role = node.message?.author?.role;
    if (role === 'user' || role === 'assistant') return true;
    if (role === 'tool') {
      const name = node.message?.author?.name;
      const command = node.message?.metadata?.command;
      if (name === 'file_search' || name === 'myfiles_browser' || command === 'context_stuff') {
        return false;
      }
      const parts = node.message?.content?.parts || [];
      return parts.some((part: any) => part && typeof part === 'object' && part.content_type === 'image_asset_pointer');
    }
    return false;
  });
  
  // Determine model from default_model_slug, fallback to assistant metadata, or unknown
  let model = conversationJson.default_model_slug || '';
  if (!model) {
    for (let i = chatNodes.length - 1; i >= 0; i--) {
      const node = chatNodes[i];
      if (node.message?.author?.role === 'assistant' && node.message?.metadata?.model_slug) {
        model = node.message.metadata.model_slug;
        break;
      }
    }
  }
  if (!model) {
    model = 'unknown';
  }
  
  // Format the YAML Frontmatter header
  const convId = conversationJson.conversation_id || conversationJson.id || '';
  let createdTimeStr = '';
  if (conversationJson.create_time) {
    createdTimeStr = new Date(conversationJson.create_time * 1000).toISOString();
  } else {
    const firstNode = pathNodes.find(n => n.message?.create_time);
    if (firstNode && firstNode.message?.create_time) {
      createdTimeStr = new Date(firstNode.message.create_time * 1000).toISOString();
    } else {
      createdTimeStr = new Date().toISOString();
    }
  }
  
  let md = '---\n';
  md += `conversation_id: "${convId}"\n`;
  if (projectName) {
    md += `project: "${projectName}"\n`;
  }
  md += `created_at: "${createdTimeStr}"\n`;
  md += `model: "${model}"\n`;
  md += '---\n\n';
  
  // Append conversation title and save metadata
  md += `# ${conversationJson.title || 'Untitled'}\n\n`;
  md += `> **Mentés időpontja:** ${localSaveTime}\n\n`;
  md += '---\n\n';
  
  const attachmentsList: Array<{ id: string; originalName: string; mimeType: string; filename: string; sandboxPath?: string; messageId?: string }> = [];
  const attachmentIdToFilename = new Map<string, string>();

  // Resolves an attachment id to a stable local filename, registering it in attachmentsList
  // for download if not already present. Shared by the inline (content.parts) path and the
  // metadata-only path below, since either can be the first (or only) place a given
  // attachment is discovered for a message. sandboxMeta is set for code-interpreter-generated
  // files (sandbox:/mnt/data/... links), which need a different download codepath (there is no
  // plain file_id lookup for these - only /conversation/{id}/interpreter/download works, keyed
  // by the message that contains the link plus the sandbox path).
  function registerAttachment(assetId: string, rawName: string | undefined, rawMimeType: string | undefined, isImageHint: boolean, sandboxMeta?: { sandboxPath: string; messageId: string }): { finalFilename: string; isImage: boolean; originalName: string } {
    let mimeType = rawMimeType || '';
    if (!mimeType) {
      mimeType = isImageHint ? 'image/png' : 'application/octet-stream';
    }
    const isImage = mimeType.startsWith('image/') || isImageHint;

    let originalName = rawName || '';
    let sanitizedName = '';
    if (!originalName) {
      const ext = getExtensionFromMime(mimeType);
      sanitizedName = `attachment-${assetId}${ext}`;
      originalName = sanitizedName;
    } else {
      sanitizedName = sanitizeAttachmentFilename(originalName);
    }

    let finalFilename = '';
    if (attachmentIdToFilename.has(assetId)) {
      finalFilename = attachmentIdToFilename.get(assetId)!;
    } else {
      let candidateName = `${chatNumber}-${sanitizedName}`;
      if (existingFilenames.has(candidateName) && globalFilenameToIdMap.has(candidateName) && globalFilenameToIdMap.get(candidateName) !== assetId) {
        const suffix = assetId.slice(-6);
        const extIndex = sanitizedName.lastIndexOf('.');
        let nameWithoutExt = extIndex !== -1 ? sanitizedName.slice(0, extIndex) : sanitizedName;
        let ext = extIndex !== -1 ? sanitizedName.slice(extIndex) : '';
        candidateName = `${chatNumber}-${nameWithoutExt}-${suffix}${ext}`;
      }
      finalFilename = candidateName;
      existingFilenames.add(finalFilename);
      attachmentIdToFilename.set(assetId, finalFilename);
      globalFilenameToIdMap.set(finalFilename, assetId);
    }

    if (!attachmentsList.some(att => att.id === assetId)) {
      attachmentsList.push({
        id: assetId,
        originalName,
        mimeType,
        filename: finalFilename,
        sandboxPath: sandboxMeta?.sandboxPath,
        messageId: sandboxMeta?.messageId
      });
    }

    return { finalFilename, isImage, originalName };
  }

  // Format the message chain
  const formattedMessages = chatNodes.map(node => {
    const role = node.message.author.role;
    const roleLabel = role === 'user' ? 'Felhasználó' : 'ChatGPT';

    const parts = node.message.content?.parts || [];
    const textParts = parts.map((part: any) => {
      if (typeof part === 'string') {
        return part;
      } else if (part && typeof part === 'object') {
        // Check if it's an attachment pointer
        let assetId: string | undefined;
        if (part.content_type === 'image_asset_pointer' || part.content_type === 'file_asset_pointer') {
          assetId = part.asset_pointer;
        } else if (part.asset_pointer || part.id) {
          assetId = part.asset_pointer || part.id;
        }

        if (assetId) {
          if (assetId.startsWith('sediment://')) {
            assetId = assetId.slice(11);
          } else if (assetId.startsWith('file-service://')) {
            assetId = assetId.slice(15);
          }
        }

        const message = node.message;
        const attachmentMeta = assetId ? message.metadata?.attachments?.find((att: any) => {
          let cleanAttId = att.id || '';
          if (cleanAttId.startsWith('sediment://')) {
            cleanAttId = cleanAttId.slice(11);
          } else if (cleanAttId.startsWith('file-service://')) {
            cleanAttId = cleanAttId.slice(15);
          }
          return cleanAttId === assetId;
        }) : undefined;

        // message.metadata.attachments is sometimes missing entirely for a given message
        // (observed for several image_asset_pointer parts), even though the part itself
        // already carries everything needed (content_type, size_bytes, dimensions) to
        // attempt a download. Don't skip those - only truly unrecognized parts (no assetId
        // and no known asset_pointer content_type) should fall through to the raw placeholder.
        const isAssetPointerPart = part.content_type === 'image_asset_pointer' || part.content_type === 'file_asset_pointer';

        if (assetId && (attachmentMeta || isAssetPointerPart)) {
          const { finalFilename, isImage, originalName } = registerAttachment(
            assetId,
            attachmentMeta?.name || part.name,
            attachmentMeta?.mime_type || part.mime_type,
            part.content_type === 'image_asset_pointer'
          );

          const relativePath = `attachments/${finalFilename}`;
          if (isImage) {
            return `![${originalName}](${relativePath})`;
          } else {
            return `[${originalName}](${relativePath})`;
          }
        }

        // Fallback for non-text attachments (images/files)
        const nameOrId = part.name || part.id || part.asset_pointer || 'unknown';
        return `[Csatolmány: ${nameOrId}]`;
      }
      return '';
    });

    // Some attached files never appear in content.parts at all (they're only listed in
    // message.metadata.attachments) - this happens for files that aren't inlined into the
    // message text/image stream (e.g. a plain file tile like a PDF or HTML upload alongside
    // an inline image in the same message). Pick up anything not already consumed above.
    const rawAttachments = node.message.metadata?.attachments || [];
    const extraAttachmentLines: string[] = [];
    for (const att of rawAttachments) {
      if (!att || !att.id) continue;
      let cleanId = att.id;
      if (cleanId.startsWith('sediment://')) {
        cleanId = cleanId.slice(11);
      } else if (cleanId.startsWith('file-service://')) {
        cleanId = cleanId.slice(15);
      }
      if (attachmentsList.some(a => a.id === cleanId)) continue;
      const { finalFilename, isImage, originalName } = registerAttachment(cleanId, att.name, att.mime_type, false);
      const relativePath = `attachments/${finalFilename}`;
      extraAttachmentLines.push(isImage ? `![${originalName}](${relativePath})` : `[${originalName}](${relativePath})`);
    }

    let contentStr = [textParts.join(''), ...extraAttachmentLines].filter(Boolean).join('\n');

    // Code-interpreter-generated files are linked as plain markdown text with a
    // "sandbox:/mnt/data/..." href (e.g. "[PDF letöltése](sandbox:/mnt/data/report.pdf)") -
    // these never appear as asset pointers or in metadata.attachments at all, so they need
    // their own detection pass over the rendered text. There's no reusable file_id for these;
    // downloading them requires the message id that carries the link plus the sandbox path
    // itself (see fetchSandboxDownloadUrl in api-client.ts).
    contentStr = contentStr.replace(/\]\(sandbox:(\/mnt\/data\/[^)]+)\)/g, (fullMatch, sandboxPath) => {
      const fileName = sandboxPath.split('/').pop() || 'file';
      const syntheticId = `sandbox::${node.message.id}::${sandboxPath}`;
      const { finalFilename } = registerAttachment(syntheticId, fileName, undefined, false, {
        sandboxPath,
        messageId: node.message.id
      });
      return `](attachments/${finalFilename})`;
    });

    // Skip empty messages (e.g. from Canvas updates or empty states)
    if (!contentStr.trim()) {
      return null;
    }

    // Close any unclosed fenced code blocks in this message
    const codeBlockRegex = /```/g;
    const matches = contentStr.match(codeBlockRegex);
    const count = matches ? matches.length : 0;
    if (count % 2 !== 0) {
      contentStr = contentStr + '\n```';
    }

    return `### ${roleLabel}\n${contentStr}`;
  }).filter((msg): msg is string => msg !== null);
  
  const rawMd = formattedMessages.join('\n\n') + '\n';
  
  return {
    markdown: md + rawMd,
    attachments: attachmentsList
  };
}

