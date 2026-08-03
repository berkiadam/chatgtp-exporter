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

      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', new Set());
      const markdown = result.markdown;
      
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

      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', new Set());
      const markdown = result.markdown;
      expect(markdown).not.toContain('System instruction');
      expect(markdown).not.toContain('Tool output');
      expect(markdown).toContain('### Felhasználó\nUser question');
      expect(markdown).toContain('### ChatGPT\nAssistant answer');
    });

    it('TC-03-02b: should filter out file_search / context_stuff tool messages but keep other tools with image_asset_pointer', () => {
      const mockConversation = {
        id: 'conv-1',
        title: 'Tool Filtering Chat',
        current_node: 'node-4',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'user' },
              content: { parts: ['User question'] },
              create_time: 1700000000
            }
          },
          'node-2': {
            id: 'node-2',
            parent: 'node-1',
            message: {
              id: 'msg-2',
              author: { role: 'tool', name: 'file_search' },
              content: {
                parts: [
                  'Make sure to include `【message_idx†source】` markers to provide citations based on this file',
                  { content_type: 'image_asset_pointer', asset_pointer: 'file-1' }
                ]
              },
              metadata: { command: 'context_stuff' },
              create_time: 1700000001
            }
          },
          'node-3': {
            id: 'node-3',
            parent: 'node-2',
            message: {
              id: 'msg-3',
              author: { role: 'tool', name: 'dalle' },
              content: {
                parts: [
                  { content_type: 'image_asset_pointer', asset_pointer: 'file-dalle' }
                ]
              },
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

      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', new Set());
      const markdown = result.markdown;
      expect(markdown).not.toContain('Make sure to include');
      expect(markdown).toContain('### Felhasználó\nUser question');
      expect(markdown).toContain('### ChatGPT\nAssistant answer');
      expect(result.attachments.some(a => a.id === 'file-dalle')).toBe(true);
      expect(result.attachments.some(a => a.id === 'file-1')).toBe(false);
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
      expect(convertToMarkdown(mock1, '2026-07-24 14:00', '001', new Set()).markdown).toContain('model: "gpt-4o"');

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
      expect(convertToMarkdown(mock2, '2026-07-24 14:00', '001', new Set()).markdown).toContain('model: "gpt-4"');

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
      expect(convertToMarkdown(mock3, '2026-07-24 14:00', '001', new Set()).markdown).toContain('model: "unknown"');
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

      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', new Set());
      const markdown = result.markdown;
      expect(markdown).toContain('Here is my image: [Csatolmány: my_cat.png] and another: [Csatolmány: file-xyz]');
    });

    it('TC-04-03: should include project name in YAML frontmatter if projectName is specified', () => {
      const mockConversation = {
        id: 'conv-proj-1',
        title: 'Project Chat',
        current_node: 'node-1',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'user' },
              content: { parts: ['Hello Project'] },
              create_time: 1700000000
            }
          }
        }
      };

      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', new Set(), 'Project-A');
      const markdown = result.markdown;
      expect(markdown).toContain('conversation_id: "conv-proj-1"\nproject: "Project-A"\ncreated_at: ');
    });

    it('TC-05-01: Személyes chat egyetlen képpel', () => {
      const mockConversation = {
        id: 'conv-att-1',
        title: 'Chat with image',
        current_node: 'node-2',
        mapping: {
          'node-1': {
            id: 'node-1',
            parent: null,
            message: {
              id: 'msg-1',
              author: { role: 'user' },
              content: {
                parts: [
                  'Here is my cat image: ',
                  {
                    content_type: 'image_asset_pointer',
                    asset_pointer: 'file_000000005cdc8246afedf2daa4e0c55c',
                    size_bytes: 12345
                  }
                ]
              },
              metadata: {
                attachments: [
                  {
                    id: 'file_000000005cdc8246afedf2daa4e0c55c',
                    name: 'cat picture.jpg',
                    mime_type: 'image/jpeg'
                  }
                ]
              },
              create_time: 1700000000
            }
          },
          'node-2': {
            id: 'node-2',
            parent: 'node-1',
            message: {
              id: 'msg-2',
              author: { role: 'assistant' },
              content: { parts: ['Nice cat!'] },
              create_time: 1700000001
            }
          }
        }
      };

      const existingFilenames = new Set<string>();
      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', existingFilenames);
      
      expect(result.markdown).toContain('Here is my cat image: ![cat picture.jpg](attachments/001-cat-picture.jpg)');
      expect(result.markdown).toContain('Nice cat!');
      expect(result.attachments).toEqual([
        {
          id: 'file_000000005cdc8246afedf2daa4e0c55c',
          originalName: 'cat picture.jpg',
          mimeType: 'image/jpeg',
          filename: '001-cat-picture.jpg'
        }
      ]);
      expect(existingFilenames.has('001-cat-picture.jpg')).toBe(true);
    });

    it('TC-05-02: Projekt chat PDF dokumentummal', () => {
      const mockConversation = {
        id: 'conv-att-2',
        title: 'Chat with PDF',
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
                  'Check this report: ',
                  {
                    content_type: 'file_asset_pointer',
                    asset_pointer: 'file_pdf_123',
                    size_bytes: 98765
                  }
                ]
              },
              metadata: {
                attachments: [
                  {
                    id: 'file_pdf_123',
                    name: 'report.pdf',
                    mime_type: 'application/pdf'
                  }
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };

      const existingFilenames = new Set<string>();
      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '002', existingFilenames, 'Project-A');
      
      expect(result.markdown).toContain('Check this report: [report.pdf](attachments/002-report.pdf)');
      expect(result.attachments).toEqual([
        {
          id: 'file_pdf_123',
          originalName: 'report.pdf',
          mimeType: 'application/pdf',
          filename: '002-report.pdf'
        }
      ]);
      expect(existingFilenames.has('002-report.pdf')).toBe(true);
    });

    it('TC-05-03: Speciális karakterek és névütközés feloldása', () => {
      const mockConversation = {
        id: 'conv-att-3',
        title: 'Chat with special characters',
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
                  {
                    content_type: 'image_asset_pointer',
                    asset_pointer: 'file_000000005cdc8246afedf2daa4e0c55c',
                  }
                ]
              },
              metadata: {
                attachments: [
                  {
                    id: 'file_000000005cdc8246afedf2daa4e0c55c',
                    name: 'kép:2026/07?szép.png',
                    mime_type: 'image/png'
                  }
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };

      // Scenario A: First time, no collisions
      const existingFilenames = new Set<string>();
      const result1 = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', existingFilenames);
      expect(result1.markdown).toContain('![kép:2026/07?szép.png](attachments/001-kep-2026-07-szep.png)');
      expect(existingFilenames.has('001-kep-2026-07-szep.png')).toBe(true);

      // Scenario B: Collision in existingFilenames, but same ID -> should reuse the name (caching)
      const existingFilenames2 = new Set<string>(['001-kep-2026-07-szep.png']);
      const result2 = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', existingFilenames2);
      expect(result2.markdown).toContain('![kép:2026/07?szép.png](attachments/001-kep-2026-07-szep.png)');

      // Scenario C: Collision in existingFilenames, but different ID -> should append last 6 chars of ID
      const existingFilenames3 = new Set<string>(['001-kep-2026-07-szep.png']);
      const mockConversationDiffId = {
        id: 'conv-att-3-diff',
        title: 'Chat with special characters diff ID',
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
                  {
                    content_type: 'image_asset_pointer',
                    asset_pointer: 'file_different_id_here_ending_999999',
                  }
                ]
              },
              metadata: {
                attachments: [
                  {
                    id: 'file_different_id_here_ending_999999',
                    name: 'kép:2026/07?szép.png',
                    mime_type: 'image/png'
                  }
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };
      const result3 = convertToMarkdown(mockConversationDiffId, '2026-07-24 14:00', '001', existingFilenames3);
      // ending of 'file_different_id_here_ending_999999' is '999999'
      expect(result3.markdown).toContain('![kép:2026/07?szép.png](attachments/001-kep-2026-07-szep-999999.png)');
      expect(existingFilenames3.has('001-kep-2026-07-szep-999999.png')).toBe(true);
    });

    it('TC-05-04: Névtelen csatolmány fallback', () => {
      const mockConversation = {
        id: 'conv-att-4',
        title: 'Unnamed attachment',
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
                  {
                    content_type: 'file_asset_pointer',
                    asset_pointer: 'file_12345'
                  }
                ]
              },
              metadata: {
                attachments: [
                  {
                    id: 'file_12345',
                    mime_type: 'application/pdf'
                  }
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };

      const existingFilenames = new Set<string>();
      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', existingFilenames);
      expect(result.markdown).toContain('[attachment-file_12345.pdf](attachments/001-attachment-file_12345.pdf)');
    });

    it('TC-05-05: Csatolmány sediment:// előtaggal', () => {
      const mockConversation = {
        id: 'conv-att-5',
        title: 'Sediment attachment',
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
                  {
                    content_type: 'image_asset_pointer',
                    asset_pointer: 'sediment://file_0000000079a48246b2e2d15f9a827bce'
                  }
                ]
              },
              metadata: {
                attachments: [
                  {
                    id: 'file_0000000079a48246b2e2d15f9a827bce',
                    name: 'elemek-listaja.png',
                    mime_type: 'image/png'
                  }
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };

      const existingFilenames = new Set<string>();
      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', existingFilenames);
      expect(result.markdown).toContain('![elemek-listaja.png](attachments/001-elemek-listaja.png)');
      expect(result.attachments).toEqual([
        {
          id: 'file_0000000079a48246b2e2d15f9a827bce',
          originalName: 'elemek-listaja.png',
          mimeType: 'image/png',
          filename: '001-elemek-listaja.png'
        }
      ]);
    });

    it('TC-03-02c: should automatically close any unclosed fenced code blocks at the end of a message', () => {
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
                  'Here is some code:\n```javascript\nconst x = 5;\n'
                ]
              },
              create_time: 1700000000
            }
          }
        }
      };

      const result = convertToMarkdown(mockConversation, '2026-07-24 14:00', '001', new Set());
      const markdown = result.markdown;
      expect(markdown).toContain('Here is some code:\n```javascript\nconst x = 5;\n\n```');
    });
  });
});
