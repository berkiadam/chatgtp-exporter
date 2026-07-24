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
export function convertToMarkdown(conversationJson: any, localSaveTime: string): string {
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
  
  // Filter for nodes that are user, assistant, or tool messages containing generated images
  const chatNodes = pathNodes.filter(node => {
    const role = node.message?.author?.role;
    if (role === 'user' || role === 'assistant') {
      return true;
    }
    if (role === 'tool') {
      const parts = node.message?.content?.parts || [];
      return parts.some((part: any) => 
        part && typeof part === 'object' && 
        (part.content_type === 'image_asset_pointer' || 
         (part.asset_pointer && String(part.asset_pointer).startsWith('sediment://')))
      );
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
    
    // Process metadata attachments (e.g. document uploads)
    const attachmentStrings: string[] = [];
    const attachments = node.message.metadata?.attachments || [];
    for (const att of attachments) {
      if (att.id) {
        attachmentStrings.push(`[Csatolmány: file-service://${att.id}]`);
      }
    }
    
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
    if (!contentStr.trim() && attachmentStrings.length === 0) {
      return null;
    }
    
    // Balance code blocks: if the message has an unclosed code block, auto-close it
    let balancedContent = contentStr;
    const backticks = balancedContent.match(/```/g) || [];
    if (backticks.length % 2 !== 0) {
      balancedContent += '\n```';
    }
    
    const prefix = attachmentStrings.length > 0 ? attachmentStrings.join('') + (contentStr.trim() ? '\n\n' : '') : '';
    const finalContent = prefix + balancedContent;
    
    return `### ${roleLabel}\n${finalContent}`;
  }).filter((msg): msg is string => msg !== null);
  
  const rawMd = formattedMessages.join('\n\n---\n\n') + '\n';
  
  return formatColonContainers(md + rawMd);
}

/**
 * Parses attributes from brace blocks (e.g. key="value" or key=value).
 */
function parseAttributes(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (!attrStr) return attrs;
  
  const regex = /(\w+)=(?:"([^"]*)"|(\S+))/g;
  let match;
  while ((match = regex.exec(attrStr)) !== null) {
    const key = match[1];
    const value = match[2] || match[3] || '';
    attrs[key] = value;
  }
  return attrs;
}

/**
 * Converts colon containers (fenced divs) like :::writing into standard markdown blockquotes.
 */
export function formatColonContainers(markdown: string): string {
  const lines = markdown.split('\n');
  const result: string[] = [];
  let inContainer = false;
  
  const startRegex = /^:::(\w+)(?:\{([^}]+)\})?$/;
  const endRegex = /^:::$/;
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    if (inContainer) {
      if (endRegex.test(trimmed)) {
        inContainer = false;
        result.push(''); // add empty line to separate
        continue;
      }
      
      // Prefix container lines with blockquote marker if not already prefixed
      if (line.startsWith('>')) {
        result.push(line);
      } else {
        result.push(`> ${line}`);
      }
    } else {
      const match = trimmed.match(startRegex);
      if (match) {
        inContainer = true;
        const name = match[1];
        const attrStr = match[2] || '';
        const attrs = parseAttributes(attrStr);
        
        const labelParts = [];
        if (attrs.variant) {
          // Capitalize variant (e.g. email -> Email)
          labelParts.push(attrs.variant.charAt(0).toUpperCase() + attrs.variant.slice(1));
        } else {
          labelParts.push(name.charAt(0).toUpperCase() + name.slice(1));
        }
        
        if (attrs.subject) {
          labelParts.push(`(Subject: ${attrs.subject})`);
        } else if (attrs.title) {
          labelParts.push(`(Title: ${attrs.title})`);
        }
        
        result.push(`> **${labelParts.join(' ')}**`);
        result.push(`>`);
      } else {
        result.push(line);
      }
    }
  }
  
  return result.join('\n');
}

