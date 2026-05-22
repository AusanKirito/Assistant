import { app, ipcMain, BrowserWindow, dialog } from 'electron';
import fs from 'fs';
import { createWindow, toggleWindow, getMainWindow, showBall } from './window';
import { createTray } from './tray';
import { registerShortcuts } from './shortcuts';
import { initDB, closeDB } from './database';
import {
  listConversations, getConversation, createConversation, deleteConversation, updateConversation,
  listMessages, createMessage, deleteMessage,
  listTodos, createTodo, updateTodo, deleteTodo,
  getSettings, setSettings,
  aiChatStream, executeToolCalls, TOOLS,
  saveAIFile, listAIFiles,
} from './ipc-handlers';
import {
  listFiles, searchFiles, readFileContent, copyFile, moveFile, deleteFile, renameFile,
} from './file-manager';
import { IPC_CHANNELS } from '../shared/constants';

app.whenReady().then(async () => {
  await initDB();
  createWindow();
  createTray();
  registerShortcuts();
  registerIpcHandlers();
});

app.on('window-all-closed', () => {
  // Don't quit on Windows when window is closed
});

app.on('before-quit', () => {
  closeDB();
});

app.on('activate', () => {
  createWindow();
});

function registerIpcHandlers() {
  // Conversations
  ipcMain.handle(IPC_CHANNELS.CONVERSATION_LIST, () => listConversations());
  ipcMain.handle(IPC_CHANNELS.CONVERSATION_GET, (_e, id: string) => getConversation(id));
  ipcMain.handle(IPC_CHANNELS.CONVERSATION_CREATE, (_e, title: string, model: string) => createConversation(title, model));
  ipcMain.handle(IPC_CHANNELS.CONVERSATION_DELETE, (_e, id: string) => deleteConversation(id));
  ipcMain.handle(IPC_CHANNELS.CONVERSATION_UPDATE, (_e, id: string, data: Record<string, unknown>) => updateConversation(id, data));

  // Messages
  ipcMain.handle(IPC_CHANNELS.MESSAGE_LIST, (_e, conversationId: string) => listMessages(conversationId));
  ipcMain.handle(IPC_CHANNELS.MESSAGE_DELETE, (_e, id: string) => deleteMessage(id));

  // AI Chat
  ipcMain.handle(IPC_CHANNELS.MESSAGE_SEND, async (event, conversationId: string, content: string, providerId?: string, attachments?: Array<{ type: string; fileName: string; content: string }>) => {
    const win = BrowserWindow.fromWebContents(event.sender);

    console.log('[Send] Attachments received:', attachments ? attachments.length : 0, attachments?.map(a => a.fileName));
    console.log('[Send] Content text:', content?.substring(0, 100));

    // Build display content for saving
    let displayContent = content;
    let hasImages = false;
    if (attachments && attachments.length > 0) {
      const fileNames = attachments.map(a => `[${a.fileName}]`).join(' ');
      displayContent = displayContent ? `${fileNames}\n${content}` : fileNames;
      hasImages = attachments.some(a => a.type === 'image');
    }
    createMessage(conversationId, 'user', displayContent);

    // Build API messages
    const history = listMessages(conversationId);
    const apiMessages: Array<{ role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>; tool_calls?: unknown; tool_call_id?: string; name?: string }> = [];

    // System prompt for todo management
    apiMessages.push({
      role: 'system',
      content: `你是HT_Assistant桌面助手。管理待办时的核心规则：
1. 在创建任何待办之前，必须先调用 list_todos 检查是否已存在相同任务
2. 用户说"完成了XX"/"XX做完了"/"已经做了XX" → 这不是新建，而是更新已有任务：先 list_todos 找到对应ID，再 update_todo(id, status="done")
3. 用户说"帮我把XX标记为完成" → 同上，更新而不是创建
4. 只在确认没有重复后才调用 create_todo
用简洁的中文回复。`,
    });

    for (let i = 0; i < history.length - 1; i++) {
      apiMessages.push({ role: history[i].role, content: history[i].content });
    }

    // Build last message content with any attachments
    if (hasImages && attachments) {
      const parts: Array<{ type: string; text?: string; image_url?: { url: string } }> = [];
      if (content) {
        parts.push({ type: 'text', text: content });
      }
      for (const att of attachments) {
        if (att.type === 'image') {
          parts.push({ type: 'image_url', image_url: { url: att.content } });
        } else {
          parts.push({ type: 'text', text: `\n[文件: ${att.fileName}]\n${att.content}` });
        }
      }
      apiMessages.push({ role: 'user', content: parts });
    } else if (attachments && attachments.length > 0) {
      let fullContent = content || '';
      for (const att of attachments) {
        fullContent += `\n\n[文件: ${att.fileName}]\n\`\`\`\n${att.content}\n\`\`\``;
      }
      apiMessages.push({ role: 'user', content: fullContent });
    } else {
      apiMessages.push({ role: 'user', content: content });
    }

    try {
      const MAX_TOOL_ROUNDS = 3;
      let finalContent = '';

      for (let round = 1; round <= MAX_TOOL_ROUNDS; round++) {
        const sendTools = round === 1 ? TOOLS : undefined;

        const result = await aiChatStream(apiMessages, providerId, sendTools, {
          onChunk: (chunk: string) => {
            if (round > 1 && win && !win.isDestroyed()) {
              win.webContents.send(IPC_CHANNELS.MESSAGE_STREAM, chunk);
            }
          },
          onDone: (_full: string) => {
            if (round > 1) finalContent = _full;
          },
          onError: (error: Error) => {
            if (win && !win.isDestroyed()) {
              win.webContents.send(IPC_CHANNELS.MESSAGE_STREAM, `\n[错误] ${error.message}`);
            }
          },
        });

        if (result.toolCalls.length === 0) {
          if (round === 1) finalContent = result.content;
          break;
        }

        // Execute tool calls
        const toolResults = executeToolCalls(result.toolCalls);

        // Notify renderer
        for (const tr of toolResults) {
          const r = tr.result as { success: boolean; todo?: unknown; todos?: unknown; error?: string };
          if (tr.name === 'create_todo' && r.success && r.todo && win && !win.isDestroyed()) {
            win.webContents.send(IPC_CHANNELS.TODO_AI_CREATED, r.todo);
            win.webContents.send(IPC_CHANNELS.MESSAGE_STREAM, `\n\n✅ 已创建待办事项`);
          } else if (tr.name === 'list_todos' && r.success && win && !win.isDestroyed()) {
            win.webContents.send(IPC_CHANNELS.TODO_AI_TOOL, r.todos);
          } else if (!r.success && win && !win.isDestroyed()) {
            console.error('[Tool] Error:', tr.name, r.error);
          }
        }

        // Add assistant message with tool_calls
        apiMessages.push({
          role: 'assistant',
          content: '',
          tool_calls: result.toolCalls.map(tc => ({
            id: tc.id,
            type: 'function' as const,
            function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
          })),
        });

        // Add tool result messages
        for (const tr of toolResults) {
          apiMessages.push({
            role: 'tool',
            tool_call_id: tr.toolCallId,
            name: tr.name,
            content: JSON.stringify(tr.result),
          });
        }
      }

      if (finalContent) {
        createMessage(conversationId, 'assistant', finalContent);
      }
      return { success: true, content: finalContent };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Unknown error';
      createMessage(conversationId, 'assistant', `[错误] ${errMsg}`);
      return { success: false, error: errMsg };
    }
  });

  // File operations
  ipcMain.handle(IPC_CHANNELS.FILE_LIST, (_e, dirPath: string) => listFiles(dirPath));
  ipcMain.handle(IPC_CHANNELS.FILE_SEARCH, (_e, query: string) => {
    const homeDir = app.getPath('home');
    return searchFiles(homeDir, query);
  });
  ipcMain.handle(IPC_CHANNELS.FILE_READ, (_e, filePath: string) => {
    try {
      return { content: readFileContent(filePath) };
    } catch {
      return { content: null, error: '无法读取文件' };
    }
  });
  ipcMain.handle(IPC_CHANNELS.FILE_COPY, (_e, src: string, dest: string) => { copyFile(src, dest); });
  ipcMain.handle(IPC_CHANNELS.FILE_MOVE, (_e, src: string, dest: string) => { moveFile(src, dest); });
  ipcMain.handle(IPC_CHANNELS.FILE_DELETE, (_e, filePath: string) => { deleteFile(filePath); });
  ipcMain.handle(IPC_CHANNELS.FILE_RENAME, (_e, filePath: string, newName: string) => { renameFile(filePath, newName); });
  ipcMain.handle(IPC_CHANNELS.FILE_SAVE_AI, (_e, conversationId: string, messageId: string, fileName: string, content: string, format?: string) =>
    saveAIFile(conversationId, messageId, fileName, content, format)
  );
  ipcMain.handle(IPC_CHANNELS.FILE_LIST_AI, () => listAIFiles());
  ipcMain.handle(IPC_CHANNELS.FILE_OPEN_DIALOG, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [
        { name: '所有文件', extensions: ['*'] },
        { name: '文档', extensions: ['txt', 'md', 'pdf', 'docx', 'pptx', 'xlsx', 'csv', 'json', 'xml'] },
        { name: '图片', extensions: ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'] },
        { name: '代码', extensions: ['js', 'ts', 'py', 'java', 'c', 'cpp', 'go', 'rs', 'html', 'css'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) return null;

    const filePath = result.filePaths[0];
    const fileName = filePath.split('\\').pop() || filePath;
    const ext = filePath.split('.').pop()?.toLowerCase() || '';

    console.log('[Upload] Selected file:', fileName, 'ext:', ext);

    const imageExts = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'];
    const docExts = ['docx', 'xlsx', 'pptx', 'pdf'];
    const textExts = ['txt', 'md', 'json', 'xml', 'yaml', 'yml', 'csv', 'log', 'env', 'gitignore', 'html', 'htm', 'css', 'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'cpp', 'h', 'hpp', 'go', 'rs', 'rb', 'php', 'sh', 'bat', 'ps1', 'sql', 'toml', 'ini', 'cfg', 'conf', 'svg'];
    const unsupportedExts = ['zip', 'rar', '7z', 'exe', 'dll', 'bin', 'dat', 'db', 'sqlite', 'mdb', 'accdb', 'xls', 'doc', 'ppt'];

    // Images
    if (imageExts.includes(ext)) {
      const buffer = fs.readFileSync(filePath);
      const base64 = buffer.toString('base64');
      const mime = ext === 'jpg' ? 'jpeg' : ext;
      console.log('[Upload] Image, base64 length:', base64.length);
      return { type: 'image', fileName, content: `data:image/${mime};base64,${base64}` };
    }

    // Office docs + PDF
    if (docExts.includes(ext)) {
      try {
        let content = '';
        if (ext === 'docx') {
          const mammoth = require('mammoth');
          const result = await mammoth.extractRawText({ path: filePath });
          content = result.value;
        } else if (ext === 'xlsx') {
          const XLSX = require('xlsx');
          const workbook = XLSX.readFile(filePath);
          const sheets = workbook.SheetNames.map((name: string) => {
            const sheet = workbook.Sheets[name];
            return `[Sheet: ${name}]\n${XLSX.utils.sheet_to_csv(sheet)}`;
          });
          content = sheets.join('\n\n');
        } else if (ext === 'pptx') {
          content = extractPptxText(filePath);
        } else if (ext === 'pdf') {
          const pdfParse = require('pdf-parse');
          const buffer = fs.readFileSync(filePath);
          const data = await pdfParse(buffer);
          content = data.text;
        }
        console.log('[Upload] Parsed doc, content length:', content.length);
        return { type: 'text', fileName, content };
      } catch (err) {
        console.error('[Upload] Parse error:', err);
        return { type: 'binary', fileName, content: `[解析文件失败: ${fileName}，请确认文件未损坏]` };
      }
    }

    // Unsupported binary
    if (unsupportedExts.includes(ext)) {
      console.log('[Upload] Unsupported binary:', ext);
      return { type: 'binary', fileName, content: `[不支持的文件类型: .${ext}]` };
    }

    // Text files
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      console.log('[Upload] Text, content length:', content.length);
      return { type: 'text', fileName, content };
    } catch {
      console.log('[Upload] Read error');
      return { type: 'binary', fileName, content: `[无法读取文件: ${fileName}]` };
    }
  });
  ipcMain.handle(IPC_CHANNELS.FILE_RECENT, () => {
    const homeDir = app.getPath('home');
    return listFiles(homeDir).slice(0, 20);
  });

  // Todos
  ipcMain.handle(IPC_CHANNELS.TODO_LIST, () => listTodos());
  ipcMain.handle(IPC_CHANNELS.TODO_CREATE, (_e, data: Record<string, unknown>) => createTodo(data));
  ipcMain.handle(IPC_CHANNELS.TODO_UPDATE, (_e, id: string, data: Record<string, unknown>) => updateTodo(id, data));
  ipcMain.handle(IPC_CHANNELS.TODO_DELETE, (_e, id: string) => deleteTodo(id));

  // Settings
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, () => getSettings());
  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET, (_e, data: Record<string, unknown>) => setSettings(data));

  // Window
  ipcMain.on(IPC_CHANNELS.WINDOW_MINIMIZE, () => {
    showBall();
  });
  ipcMain.on(IPC_CHANNELS.WINDOW_TOGGLE, () => toggleWindow());
  ipcMain.on('ball:click', () => toggleWindow());
  ipcMain.on('ball:move', (_e, dx: number, dy: number) => {
    const ballWin = BrowserWindow.fromWebContents(_e.sender);
    if (ballWin) {
      const [x, y] = ballWin.getPosition();
      ballWin.setPosition(x + dx, y + dy);
    }
  });
}

// PPTX text extraction (PPTX is a ZIP of XML files)
function extractPptxText(filePath: string): string {
  const AdmZip = require('adm-zip');
  const zip = new AdmZip(filePath);
  const entries = zip.getEntries();
  const slideTexts: string[] = [];

  // Sort slide entries numerically
  const slideEntries = entries
    .filter((e: { entryName: string }) => /ppt\/slides\/slide\d+\.xml/.test(e.entryName))
    .sort((a: { entryName: string }, b: { entryName: string }) => {
      const an = parseInt(a.entryName.match(/slide(\d+)/)?.[1] || '0');
      const bn = parseInt(b.entryName.match(/slide(\d+)/)?.[1] || '0');
      return an - bn;
    });

  for (const entry of slideEntries) {
    const xml = entry.getData().toString('utf-8');
    // Extract text from <a:t> tags
    const texts = xml.match(/<a:t[^>]*>([^<]*)<\/a:t>/g);
    if (texts) {
      const slideText = texts
        .map((t: string) => t.replace(/<a:t[^>]*>/, '').replace(/<\/a:t>/, ''))
        .filter((t: string) => t.trim())
        .join('\n');
      if (slideText.trim()) {
        slideTexts.push(slideText);
      }
    }
  }

  return slideTexts.length > 0 ? slideTexts.map((t, i) => `[Slide ${i + 1}]\n${t}`).join('\n\n') : '[PPTX 文件无文本内容或无法解析]';
}
