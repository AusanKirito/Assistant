export const IPC_CHANNELS = {
  // Conversations
  CONVERSATION_LIST: 'conversation:list',
  CONVERSATION_GET: 'conversation:get',
  CONVERSATION_CREATE: 'conversation:create',
  CONVERSATION_DELETE: 'conversation:delete',
  CONVERSATION_UPDATE: 'conversation:update',

  // Messages
  MESSAGE_LIST: 'message:list',
  MESSAGE_SEND: 'message:send',
  MESSAGE_DELETE: 'message:delete',
  MESSAGE_STREAM: 'message:stream',

  // File operations
  FILE_LIST: 'file:list',
  FILE_SEARCH: 'file:search',
  FILE_READ: 'file:read',
  FILE_COPY: 'file:copy',
  FILE_MOVE: 'file:move',
  FILE_DELETE: 'file:delete',
  FILE_RENAME: 'file:rename',
  FILE_RECENT: 'file:recent',
  FILE_SAVE_AI: 'file:save-ai',
  FILE_LIST_AI: 'file:list-ai',
  FILE_OPEN_DIALOG: 'file:open-dialog',

  // Todos
  TODO_LIST: 'todo:list',
  TODO_CREATE: 'todo:create',
  TODO_UPDATE: 'todo:update',
  TODO_DELETE: 'todo:delete',
  TODO_AI_CREATED: 'todo:ai-created',
  TODO_AI_TOOL: 'todo:ai-tool',

  // Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',

  // Window
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_TOGGLE: 'window:toggle',
} as const;

export const DEFAULT_PROVIDER = {
  id: 'default',
  name: '默认',
  apiUrl: 'https://api.openai.com/v1/chat/completions',
  apiKey: '',
  model: 'gpt-4o',
  headers: {},
  extraBody: {},
};

export const APP_NAME = 'HT_Assistant';
