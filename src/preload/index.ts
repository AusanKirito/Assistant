import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/constants';

const api = {
  // Conversations
  listConversations: () => ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_LIST),
  getConversation: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_GET, id),
  createConversation: (title: string, model: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_CREATE, title, model),
  deleteConversation: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_DELETE, id),
  updateConversation: (id: string, data: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC_CHANNELS.CONVERSATION_UPDATE, id, data),

  // Messages
  listMessages: (conversationId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.MESSAGE_LIST, conversationId),
  deleteMessage: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.MESSAGE_DELETE, id),

  // AI Chat
  sendMessage: (conversationId: string, content: string, providerId?: string, attachments?: Array<{ type: string; fileName: string; content: string }>) =>
    ipcRenderer.invoke(IPC_CHANNELS.MESSAGE_SEND, conversationId, content, providerId, attachments),
  onStreamChunk: (callback: (chunk: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, chunk: string) => callback(chunk);
    ipcRenderer.on(IPC_CHANNELS.MESSAGE_STREAM, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.MESSAGE_STREAM, handler);
  },

  // File operations
  listFiles: (dirPath: string) => ipcRenderer.invoke(IPC_CHANNELS.FILE_LIST, dirPath),
  searchFiles: (query: string) => ipcRenderer.invoke(IPC_CHANNELS.FILE_SEARCH, query),
  readFile: (filePath: string) => ipcRenderer.invoke(IPC_CHANNELS.FILE_READ, filePath),
  copyFile: (src: string, dest: string) => ipcRenderer.invoke(IPC_CHANNELS.FILE_COPY, src, dest),
  moveFile: (src: string, dest: string) => ipcRenderer.invoke(IPC_CHANNELS.FILE_MOVE, src, dest),
  deleteFile: (filePath: string) => ipcRenderer.invoke(IPC_CHANNELS.FILE_DELETE, filePath),
  renameFile: (filePath: string, newName: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FILE_RENAME, filePath, newName),
  getRecentFiles: () => ipcRenderer.invoke(IPC_CHANNELS.FILE_RECENT),
  saveAIFile: (conversationId: string, messageId: string, fileName: string, content: string, format?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FILE_SAVE_AI, conversationId, messageId, fileName, content, format),
  listAIFiles: () => ipcRenderer.invoke(IPC_CHANNELS.FILE_LIST_AI),
  openFileDialog: () => ipcRenderer.invoke(IPC_CHANNELS.FILE_OPEN_DIALOG),

  // Todos
  listTodos: () => ipcRenderer.invoke(IPC_CHANNELS.TODO_LIST),
  createTodo: (todo: Record<string, unknown>) => ipcRenderer.invoke(IPC_CHANNELS.TODO_CREATE, todo),
  updateTodo: (id: string, data: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC_CHANNELS.TODO_UPDATE, id, data),
  deleteTodo: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.TODO_DELETE, id),

  // Settings
  getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  setSettings: (settings: Record<string, unknown>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, settings),

  // Window
  minimizeWindow: () => ipcRenderer.send(IPC_CHANNELS.WINDOW_MINIMIZE),
  toggleWindow: () => ipcRenderer.send(IPC_CHANNELS.WINDOW_TOGGLE),

  // AI Tool events
  onAITodoCreated: (callback: (todo: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, todo: unknown) => callback(todo);
    ipcRenderer.on(IPC_CHANNELS.TODO_AI_CREATED, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.TODO_AI_CREATED, handler);
  },
  onAITodoTool: (callback: (todos: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, todos: unknown) => callback(todos);
    ipcRenderer.on(IPC_CHANNELS.TODO_AI_TOOL, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.TODO_AI_TOOL, handler);
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);

export type ElectronAPI = typeof api;
