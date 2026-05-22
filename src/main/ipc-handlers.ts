import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { queryAll, queryOne, runAndSave } from './database';
import { v4 as uuidv4 } from 'uuid';
import type { Conversation, Message, Todo, AppSettings } from '../shared/types';
import { DEFAULT_PROVIDER } from '../shared/constants';
import https from 'https';
import http from 'http';
import { URL } from 'url';

// ── Conversations ──

export function listConversations(): Conversation[] {
  return queryAll<Conversation>('SELECT * FROM conversations ORDER BY updated_at DESC').map(parseConversation);
}

export function getConversation(id: string): Conversation | undefined {
  const row = queryOne<Conversation>('SELECT * FROM conversations WHERE id = ?', [id]);
  return row ? parseConversation(row) : undefined;
}

export function createConversation(title: string, model: string): Conversation {
  const id = uuidv4();
  const now = new Date().toISOString();
  runAndSave('INSERT INTO conversations (id, title, model, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, title, model, now, now]);
  return { id, title, model, createdAt: now, updatedAt: now };
}

export function deleteConversation(id: string) {
  runAndSave('DELETE FROM messages WHERE conversation_id = ?', [id]);
  runAndSave('DELETE FROM conversations WHERE id = ?', [id]);
}

export function updateConversation(id: string, data: Partial<Conversation>) {
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      fields.push(`${camelToSnake(key)} = ?`);
      values.push(value);
    }
  }
  if (fields.length > 0) {
    values.push(id);
    runAndSave(`UPDATE conversations SET ${fields.join(', ')}, updated_at = datetime('now') WHERE id = ?`, values);
  }
}

// ── Messages ──

export function listMessages(conversationId: string): Message[] {
  return queryAll<Message>('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC', [conversationId]).map(parseMessage);
}

export function createMessage(conversationId: string, role: 'user' | 'assistant' | 'system', content: string): Message {
  const id = uuidv4();
  const now = new Date().toISOString();
  runAndSave('INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)', [id, conversationId, role, content, now]);
  runAndSave("UPDATE conversations SET updated_at = datetime('now') WHERE id = ?", [conversationId]);
  return { id, conversationId, role, content, createdAt: now };
}

export function deleteMessage(id: string) {
  runAndSave('DELETE FROM messages WHERE id = ?', [id]);
}

// ── Todos ──

export function listTodos(): Todo[] {
  const rows = queryAll<Record<string, unknown>>('SELECT * FROM todos WHERE status != ? ORDER BY priority ASC, due_date ASC', ['archived']);
  return rows.map(parseTodo);
}

export function createTodo(data: Partial<Todo>): Todo {
  const id = uuidv4();
  const now = new Date().toISOString();
  runAndSave(
    'INSERT INTO todos (id, title, description, priority, status, due_date, tags, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, data.title || '', data.description || '', data.priority || 2, data.status || 'pending', data.dueDate || null, JSON.stringify(data.tags || []), now, now]
  );
  const todo = queryOne<Todo>('SELECT * FROM todos WHERE id = ?', [id]);
  return todo ? parseTodo(todo) : { id, title: data.title || '', description: data.description || '', priority: 2, status: 'pending', dueDate: null, tags: [], createdAt: now, updatedAt: now };
}

export function updateTodo(id: string, data: Partial<Todo>) {
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      const col = camelToSnake(key);
      fields.push(`${col} = ?`);
      values.push(key === 'tags' ? JSON.stringify(value) : value);
    }
  }
  if (fields.length > 0) {
    values.push(id);
    runAndSave(`UPDATE todos SET ${fields.join(', ')}, updated_at = datetime('now') WHERE id = ?`, values);
  }
}

export function deleteTodo(id: string) {
  runAndSave('DELETE FROM todos WHERE id = ?', [id]);
}

// ── AI Files ──

export interface AIFile {
  id: string;
  conversationId: string;
  messageId: string;
  fileName: string;
  filePath: string;
  createdAt: string;
}

export async function saveAIFile(conversationId: string, messageId: string, fileName: string, content: string, format?: string): Promise<AIFile> {
  const id = uuidv4();
  const now = new Date().toISOString();
  const dir = path.join(app.getPath('userData'), 'ai-files');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  // Adjust extension based on format
  const extMap: Record<string, string> = { docx: '.docx', pdf: '.pdf', txt: '.txt' };
  const fmt = format || 'txt';
  const finalName = fileName.replace(/\.[^.]+$/, '') + (extMap[fmt] || '.txt');
  const filePath = path.join(dir, finalName);

  const { generateDocument } = await import('./document-generator');
  await generateDocument(content, fmt as 'txt' | 'docx' | 'pdf', filePath);

  runAndSave(
    'INSERT INTO ai_files (id, conversation_id, message_id, file_name, file_path, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [id, conversationId, messageId, finalName, filePath, now]
  );
  return { id, conversationId, messageId, fileName: finalName, filePath, createdAt: now };
}

export function listAIFiles(): AIFile[] {
  return queryAll<Record<string, unknown>>('SELECT * FROM ai_files ORDER BY created_at DESC').map(parseAIFile);
}

// ── Settings ──

export function getSettings(): AppSettings {
  const defaults: AppSettings = {
    providers: [DEFAULT_PROVIDER],
    activeProviderId: 'default',
    theme: 'system',
    language: 'zh',
    shortcut: 'Alt+Space',
    autoStart: false,
    windowWidth: 420,
    windowHeight: 640,
  };
  const row = queryOne<{ value: string }>('SELECT value FROM settings WHERE key = ?', ['app']);
  if (row) {
    try {
      const saved = JSON.parse(row.value);
      return { ...defaults, ...saved };
    } catch {}
  }
  return defaults;
}

export function setSettings(data: Partial<AppSettings>) {
  const current = getSettings();
  const merged = { ...current, ...data };
  runAndSave('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['app', JSON.stringify(merged)]);
}

// ── AI Chat (streaming) ──

export interface StreamCallbacks {
  onChunk: (chunk: string) => void;
  onDone: (fullContent: string) => void;
  onError: (error: Error) => void;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

interface RawToolCall {
  index: number;
  id?: string;
  name?: string;
  arguments: string;
}

export const TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'list_todos',
      description: '查询当前的待办事项列表。在创建新待办之前必须先调用此函数，检查是否已存在相同或类似的任务，避免重复创建。',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'create_todo',
      description: '创建一个全新的待办事项。仅当 list_todos 确认不存在相同任务时才调用。如果用户说"完成了XX"、"XX做完了"，应使用 update_todo 标记为完成，而不是创建新的。',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: '待办事项标题，简洁明确' },
          description: { type: 'string', description: '详细描述或补充信息' },
          priority: { type: 'integer', enum: [1, 2, 3], description: '优先级: 1=高, 2=中(默认), 3=低' },
          dueDate: { type: 'string', description: '截止日期，ISO 8601格式如 2026-05-25T15:00:00' },
          tags: { type: 'array', items: { type: 'string' }, description: '标签列表，如 ["工作", "紧急"]' },
        },
        required: ['title'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'update_todo',
      description: '更新已有待办事项。当用户提到"完成了"、"做完了"、"已经做完"、"标记为"某个任务时，必须使用此函数将其状态改为 done。先调用 list_todos 获取待办ID，再调用此函数。也可用于修改优先级、标题等。',
      parameters: {
        type: 'object',
        properties: {
          id: { type: 'string', description: '待办事项ID（通过 list_todos 获取）' },
          status: { type: 'string', enum: ['pending', 'done', 'archived'], description: '新状态，如标记完成设为 "done"' },
          title: { type: 'string', description: '新标题（可选）' },
          priority: { type: 'integer', enum: [1, 2, 3], description: '新优先级（可选）' },
        },
        required: ['id'],
      },
    },
  },
];

export async function aiChatStream(
  messages: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>; tool_calls?: unknown; tool_call_id?: string; name?: string }>,
  providerId?: string,
  tools?: typeof TOOLS,
  callbacks?: StreamCallbacks
): Promise<{ content: string; toolCalls: ToolCall[] }> {
  const settings = getSettings();
  const provider = settings.providers.find(p => p.id === (providerId || settings.activeProviderId)) || settings.providers[0];
  if (!provider || !provider.apiKey) {
    throw new Error('请先配置 AI API Key');
  }

  const url = new URL(provider.apiUrl);
  const isHttps = url.protocol === 'https:';
  const transport = isHttps ? https : http;

  const bodyObj: Record<string, unknown> = {
    model: provider.model,
    messages,
    stream: true,
    ...provider.extraBody,
  };
  if (tools && tools.length > 0) {
    bodyObj.tools = tools;
  }

  const body = JSON.stringify(bodyObj);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${provider.apiKey}`,
    ...provider.headers,
  };

  return new Promise((resolve, reject) => {
    const req = transport.request(
      url,
      { method: 'POST', headers },
      (res) => {
        if (res.statusCode !== 200) {
          let errorBody = '';
          res.on('data', (chunk: Buffer) => { errorBody += chunk.toString(); });
          res.on('end', () => {
            let msg = `API 请求失败 (${res.statusCode})`;
            try { const err = JSON.parse(errorBody); msg = err.error?.message || msg; } catch {}
            reject(new Error(msg));
          });
          return;
        }

        let fullContent = '';
        let buffer = '';
        const rawToolCalls: RawToolCall[] = [];

        res.on('data', (chunk: Buffer) => {
          buffer += chunk.toString();
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith('data: ')) continue;
            const data = trimmed.slice(6);
            if (data === '[DONE]') continue;

            try {
              const parsed = JSON.parse(data);
              const delta = parsed.choices?.[0]?.delta;

              if (delta?.content) {
                fullContent += delta.content;
                callbacks?.onChunk(delta.content);
              }

              if (delta?.tool_calls) {
                for (const tc of delta.tool_calls) {
                  const idx: number = tc.index ?? 0;
                  if (!rawToolCalls[idx]) {
                    rawToolCalls[idx] = { index: idx, id: tc.id || '', name: '', arguments: '' };
                  }
                  if (tc.id) rawToolCalls[idx].id = tc.id;
                  if (tc.function?.name) rawToolCalls[idx].name = tc.function.name;
                  if (tc.function?.arguments) rawToolCalls[idx].arguments += tc.function.arguments;
                }
              }
            } catch {}
          }
        });

        res.on('end', () => {
          const toolCalls: ToolCall[] = rawToolCalls
            .filter(tc => tc && tc.name)
            .map(tc => {
              let args: Record<string, unknown> = {};
              try { args = JSON.parse(tc.arguments); } catch {}
              return { id: tc.id!, name: tc.name, arguments: args };
            });

          callbacks?.onDone(fullContent);
          resolve({ content: fullContent, toolCalls });
        });

        res.on('error', (err) => {
          callbacks?.onError(err);
          reject(err);
        });
      }
    );

    req.on('error', (err) => {
      callbacks?.onError(err);
      reject(err);
    });

    req.write(body);
    req.end();
  });
}

export function executeToolCalls(toolCalls: ToolCall[]): Array<{ toolCallId: string; name: string; result: unknown }> {
  const results: Array<{ toolCallId: string; name: string; result: unknown }> = [];

  for (const tc of toolCalls) {
    try {
      switch (tc.name) {
        case 'create_todo': {
          const todo = createTodo({
            title: tc.arguments.title as string,
            description: (tc.arguments.description as string) || '',
            priority: (tc.arguments.priority as 1 | 2 | 3) || 2,
            dueDate: (tc.arguments.dueDate as string) || null,
            tags: (tc.arguments.tags as string[]) || [],
          });
          results.push({ toolCallId: tc.id, name: tc.name, result: { success: true, todo } });
          break;
        }
        case 'list_todos': {
          const todos = listTodos();
          results.push({ toolCallId: tc.id, name: tc.name, result: { success: true, todos } });
          break;
        }
        case 'update_todo': {
          updateTodo(tc.arguments.id as string, {
            status: tc.arguments.status as Todo['status'] | undefined,
            title: tc.arguments.title as string | undefined,
            priority: tc.arguments.priority as 1 | 2 | 3 | undefined,
          });
          results.push({ toolCallId: tc.id, name: tc.name, result: { success: true } });
          break;
        }
        default:
          results.push({ toolCallId: tc.id, name: tc.name, result: { success: false, error: `未知功能: ${tc.name}` } });
      }
    } catch (err) {
      results.push({ toolCallId: tc.id, name: tc.name, result: { success: false, error: String(err) } });
    }
  }

  return results;
}

// ── Helpers ──

function camelToSnake(str: string): string {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function parseConversation(row: Record<string, unknown>): Conversation {
  return {
    id: row.id as string,
    title: row.title as string,
    model: row.model as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function parseMessage(row: Record<string, unknown>): Message {
  return {
    id: row.id as string,
    conversationId: row.conversation_id as string,
    role: row.role as 'user' | 'assistant' | 'system',
    content: row.content as string,
    createdAt: row.created_at as string,
  };
}

function parseTodo(row: Record<string, unknown>): Todo {
  let tags: string[] = [];
  try { tags = JSON.parse(row.tags as string); } catch {}
  return {
    id: row.id as string,
    title: row.title as string,
    description: row.description as string,
    priority: row.priority as 1 | 2 | 3,
    status: row.status as 'pending' | 'done' | 'archived',
    dueDate: row.due_date as string | null,
    tags,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function parseAIFile(row: Record<string, unknown>): AIFile {
  return {
    id: row.id as string,
    conversationId: row.conversation_id as string,
    messageId: row.message_id as string,
    fileName: row.file_name as string,
    filePath: row.file_path as string,
    createdAt: row.created_at as string,
  };
}
