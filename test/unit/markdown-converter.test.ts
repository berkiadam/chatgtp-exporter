import { describe, it, expect } from 'vitest';
import { convertToMarkdown, sanitizeFilename } from '../../src/markdown-converter.js';

describe('Markdown Converter Unit Tests', () => {
  describe('sanitizeFilename', () => {
    it('TC-03-04: should sanitize titles and handle empty cases', () => {
      expect(sanitizeFilename('Test/Chat?')).toBe('Test-Chat');
      expect(sanitizeFilename('咖啡')).toBe('咖啡');
      expect(sanitizeFilename('  ')).toBe('untitled');
      expect(sanitizeFilename('*?!')).toBe('untitled');
    });
  });

  describe('convertToMarkdown', () => {
    it('TC-03-01: should extract the active branch chronologically (reversed parent chain)', () => {
      const mockConversation = {
        id: 'conv-1',
        title: 'Active Chain Chat',
        current_node: 'node-3',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'user' },
              content: { parts: ['Hello'] },
              create_time: 1700000000
            }
          },
          'node-2': {
            id: 'node-2',
            parent: 'node-1',
            message: {
              id: 'msg-2',
              author: { role: 'assistant' },
              content: { parts: ['Hi there'] },
              create_time: 1700000001,
              metadata: { model_slug: 'gpt-4o' }
            }
          },
          'node-3': {
            id: 'node-3',
            parent: 'node-2',
            message: {
              id: 'msg-3',
              author: { role: 'user' },
              content: { parts: ['How are you?'] },
              create_time: 1700000002
            }
          },
          'node-4-inactive': {
            id: 'node-4-inactive',
            parent: 'node-2',
            message: {
              id: 'msg-4',
              author: { role: 'user' },
              content: { parts: ['Inactive branch content'] },
              create_time: 1700000003
            }
          }
        }
      };

      const markdown = convertToMarkdown(mockConversation, '2026-07-24 14:00');
      
      // Should contain the active branch messages in order: Hello -> Hi there -> How are you?
      expect(markdown).toContain('### Felhasználó\nHello');
      expect(markdown).toContain('### ChatGPT\nHi there');
      expect(markdown).toContain('### Felhasználó\nHow are you?');
      expect(markdown).not.toContain('Inactive branch content');
    });

    it('TC-03-02: should filter out system and tool messages, keeping only user and assistant', () => {
      const mockConversation = {
        id: 'conv-1',
        title: 'Filtered Roles Chat',
        current_node: 'node-4',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'system' },
              content: { parts: ['System instruction'] },
              create_time: 1700000000
            }
          },
          'node-2': {
            id: 'node-2',
            parent: 'node-1',
            message: {
              id: 'msg-2',
              author: { role: 'user' },
              content: { parts: ['User question'] },
              create_time: 1700000001
            }
          },
          'node-3': {
            id: 'node-3',
            parent: 'node-2',
            message: {
              id: 'msg-3',
              author: { role: 'tool' },
              content: { parts: ['Tool output'] },
              create_time: 1700000002
            }
          },
          'node-4': {
            id: 'node-4',
            parent: 'node-3',
            message: {
              id: 'msg-4',
              author: { role: 'assistant' },
              content: { parts: ['Assistant answer'] },
              create_time: 1700000003
            }
          }
        }
      };

      const markdown = convertToMarkdown(mockConversation, '2026-07-24 14:00');
      expect(markdown).not.toContain('System instruction');
      expect(markdown).not.toContain('Tool output');
      expect(markdown).toContain('### Felhasználó\nUser question');
      expect(markdown).toContain('### ChatGPT\nAssistant answer');
    });

    it('TC-03-03: should determine model from default_model_slug, fallback to assistant message metadata, or return "unknown"', () => {
      // 1. default_model_slug exists
      const mock1 = {
        id: 'conv-1',
        title: 'Model Chat',
        default_model_slug: 'gpt-4o',
        current_node: 'node-1',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'assistant' },
              content: { parts: ['Response'] },
              create_time: 1700000000
            }
          }
        }
      };
      expect(convertToMarkdown(mock1, '2026-07-24 14:00')).toContain('model: "gpt-4o"');

      // 2. default_model_slug missing, fallback to assistant message metadata
      const mock2 = {
        id: 'conv-2',
        title: 'Model Chat',
        current_node: 'node-1',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'assistant' },
              content: { parts: ['Response'] },
              create_time: 1700000000,
              metadata: { model_slug: 'gpt-4' }
            }
          }
        }
      };
      expect(convertToMarkdown(mock2, '2026-07-24 14:00')).toContain('model: "gpt-4"');

      // 3. neither exists
      const mock3 = {
        id: 'conv-3',
        title: 'Model Chat',
        current_node: 'node-1',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'assistant' },
              content: { parts: ['Response'] },
              create_time: 1700000000
            }
          }
        }
      };
      expect(convertToMarkdown(mock3, '2026-07-24 14:00')).toContain('model: "unknown"');
    });

    it('TC-03-05: should replace unsupported multimodal content with placeholders', () => {
      const mockConversation = {
        id: 'conv-1',
        title: 'Multimodal Chat',
        current_node: 'node-1',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'user' },
              content: {
                parts: [
                  'Here is my image: ',
                  { id: 'file-abc', name: 'my_cat.png' },
                  ' and another: ',
                  { id: 'file-xyz' }
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };

      const markdown = convertToMarkdown(mockConversation, '2026-07-24 14:00');
      expect(markdown).toContain('Here is my image: [Csatolmány: my_cat.png] and another: [Csatolmány: file-xyz]');
    });

    it('TC-03-13: should format colon containers (fenced divs) as standard blockquotes', () => {
      const mockConversation = {
        id: 'conv-1',
        title: 'Container Chat',
        current_node: 'node-1',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'assistant' },
              content: {
                parts: [
                  'Here is the email:\n\n:::writing{variant="email" subject="Hello World" id="123"}\nHi Josef,\n\nHow are you?\n:::\n\nHope this helps.'
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };

      const markdown = convertToMarkdown(mockConversation, '2026-07-24 14:00');
      expect(markdown).toContain('> **Email (Subject: Hello World)**');
      expect(markdown).toContain('> Hi Josef,');
      expect(markdown).toContain('> How are you?');
      expect(markdown).toContain('Hope this helps.');
      expect(markdown).not.toContain(':::');
    });

    it('TC-03-14: should auto-close unclosed code blocks at the end of messages', () => {
      const mockConversation = {
        id: 'conv-1',
        title: 'Unclosed Code Block Chat',
        current_node: 'node-1',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'assistant' },
              content: {
                parts: [
                  'Here is some code:\n```javascript\nconsole.log("hello");\n// forgot to close'
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };

      const markdown = convertToMarkdown(mockConversation, '2026-07-24 14:00');
      expect(markdown).toContain('// forgot to close\n```');
    });

    it('TC-03-15: should include tool messages that contain generated images as ChatGPT responses', () => {
      const mockConversation = {
        id: 'conv-1',
        title: 'DALL-E Image Chat',
        current_node: 'node-2',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'user' },
              content: { parts: ['generate a cat'] },
              create_time: 1700000000
            }
          },
          'node-2': {
            id: 'node-2',
            parent: 'node-1',
            message: {
              id: 'msg-2',
              author: { role: 'tool' },
              content: {
                parts: [
                  {
                    content_type: 'image_asset_pointer',
                    asset_pointer: 'sediment://file_cat_image'
                  }
                ]
              },
              create_time: 1700000001
            }
          }
        }
      };

      const markdown = convertToMarkdown(mockConversation, '2026-07-24 14:00');
      expect(markdown).toContain('### Felhasználó\ngenerate a cat');
      expect(markdown).toContain('### ChatGPT\n[Csatolmány: sediment://file_cat_image]');
    });

    it('TC-03-16: should include file attachments from message metadata as file-service references', () => {
      const mockConversation = {
        id: 'conv-1',
        title: 'Metadata Attachment Chat',
        current_node: 'node-1',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'user' },
              content: { parts: ['Summarize this document'] },
              metadata: {
                attachments: [
                  {
                    id: 'file-xyz123',
                    name: 'report.pdf'
                  }
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };

      const markdown = convertToMarkdown(mockConversation, '2026-07-24 14:00');
      expect(markdown).toContain('[Csatolmány: file-service://file-xyz123]');
      expect(markdown).toContain('Summarize this document');
    });
  });
});
