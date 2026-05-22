export interface Conversation {
  id: string;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
}

export interface Todo {
  id: string;
  title: string;
  description: string;
  priority: 1 | 2 | 3;
  status: 'pending' | 'done' | 'archived';
  dueDate: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AIProvider {
  id: string;
  name: string;
  apiUrl: string;
  apiKey: string;
  model: string;
  headers: Record<string, string>;
  extraBody: Record<string, unknown>;
}

export interface AppSettings {
  providers: AIProvider[];
  activeProviderId: string;
  theme: 'light' | 'dark' | 'system';
  language: 'zh' | 'en';
  shortcut: string;
  autoStart: boolean;
  windowWidth: number;
  windowHeight: number;
}
