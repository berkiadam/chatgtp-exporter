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
export function convertToMarkdown(conversationJson: any, localSaveTime: string, projectName?: string): string {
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
  
  // Filter for nodes that are user or assistant messages only
  const chatNodes = pathNodes.filter(node => {
    const role = node.message?.author?.role;
    return role === 'user' || role === 'assistant';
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
  
  // Format the message chain
  const formattedMessages = chatNodes.map(node => {
    const role = node.message.author.role;
    const roleLabel = role === 'user' ? 'Felhasználó' : 'ChatGPT';

    const parts = node.message.content?.parts || [];
    const textParts = parts.map((part: any) => {
      if (typeof part === 'string') {
        return part;
      } else if (part && typeof part === 'object') {
        // Fallback for non-text attachments (images/files)
        const nameOrId = part.name || part.id || part.asset_pointer || 'unknown';
        return `[Csatolmány: ${nameOrId}]`;
      }
      return '';
    });
    
    const contentStr = textParts.join('');
    // Skip empty messages (e.g. from Canvas updates or empty states)
    if (!contentStr.trim()) {
      return null;
    }

    return `### ${roleLabel}\n${contentStr}`;
  }).filter((msg): msg is string => msg !== null);
  
  const rawMd = formattedMessages.join('\n\n') + '\n';
  
  return md + rawMd;
}

