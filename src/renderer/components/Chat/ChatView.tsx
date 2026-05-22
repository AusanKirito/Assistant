import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Plus, Trash2, Mic, Image, Search, MessageSquare, PanelLeftClose, PanelLeft, Save, Paperclip, X } from 'lucide-react';
import { useChatStore } from '../../stores/chatStore';
import { useSettingsStore } from '../../stores/settingsStore';

export default function ChatView() {
  const {
    conversations, currentConversationId, messages, streamingContent,
    isStreaming, sidebarOpen, loadConversations, createConversation, deleteConversation,
    selectConversation, sendMessage, setSidebarOpen,
  } = useChatStore();

  const { settings } = useSettingsStore();
  const [input, setInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [attachments, setAttachments] = useState<Array<{ type: string; fileName: string; content: string }>>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { loadConversations(); }, []);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, streamingContent]);

  const handleSend = async () => {
    const text = input.trim();
    const hasAttachments = attachments.length > 0;
    if (!text && !hasAttachments) return;
    if (isStreaming) return;

    let convId = currentConversationId;
    if (!convId) {
      const activeProvider = settings?.providers.find(p => p.id === settings?.activeProviderId);
      convId = await createConversation(text.slice(0, 40) || '文件分析', activeProvider?.model || 'gpt-4o');
      await selectConversation(convId);
    }
    setInput('');
    const currentAttachments = [...attachments];
    setAttachments([]);
    await sendMessage(text, currentAttachments.length > 0 ? currentAttachments : undefined);
    await loadConversations();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const [saveMenuMsgId, setSaveMenuMsgId] = useState<string | null>(null);

  const handleSaveAIFile = async (msgId: string, content: string, format: string) => {
    setSaveMenuMsgId(null);
    const extMap: Record<string, string> = { docx: '.docx', pdf: '.pdf', txt: '.md' };
    const fileName = `ai-response-${msgId.slice(0, 8)}${extMap[format] || '.md'}`;
    try {
      await window.electronAPI.saveAIFile(currentConversationId || '', msgId, fileName, content, format);
    } catch (err) {
      console.error('Save failed:', err);
    }
  };

  const handleFileUpload = async () => {
    try {
      const result = await window.electronAPI.openFileDialog();
      if (result) {
        setAttachments(prev => [...prev, result]);
      }
    } catch (err) {
      console.error('File upload failed:', err);
    }
  };

  const removeAttachment = (idx: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== idx));
  };

  const filteredConversations = conversations.filter(c =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <div
        className={`border-r border-[var(--border-color)] flex flex-col bg-white dark:bg-[var(--bg-secondary)] shrink-0 overflow-hidden transition-all duration-200 ${
          sidebarOpen ? 'w-36' : 'w-0 border-r-0'
        }`}
      >
        <div className="p-2">
          <div className="relative mb-2">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]" />
            <input
              type="text"
              placeholder="搜索对话..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-6 pr-2 py-1 text-xs rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <button
            onClick={async () => {
              const id = await createConversation('新对话', 'gpt-4o');
              await selectConversation(id);
            }}
            className="w-full flex items-center justify-center gap-1 px-2 py-1.5 text-xs bg-white dark:bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-md hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
          >
            <Plus size={14} /> 新对话
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 space-y-0.5">
          {filteredConversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => selectConversation(conv.id)}
              className={`group flex items-center justify-between px-2 py-1.5 rounded-md cursor-pointer text-xs transition-colors ${
                conv.id === currentConversationId
                  ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                  : 'hover:bg-[var(--bg-tertiary)] text-[var(--text-secondary)]'
              }`}
            >
              <span className="truncate flex-1">{conv.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConversation(conv.id);
                }}
                className="opacity-0 group-hover:opacity-100 text-[var(--text-tertiary)] hover:text-red-500 transition-all"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Toggle sidebar + context info */}
        <div className="flex items-center gap-1 px-2 py-1 border-b border-[var(--border-color)]">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors"
            title={sidebarOpen ? '收起侧栏' : '展开侧栏'}
          >
            {sidebarOpen ? <PanelLeftClose size={14} /> : <PanelLeft size={14} />}
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-3">
          {messages.length === 0 && !isStreaming && (
            <div className="flex flex-col items-center justify-center h-full text-[var(--text-tertiary)]">
              <MessageSquare size={32} className="mb-2 opacity-50" />
              <p className="text-sm">开始一段新对话</p>
              <p className="text-xs mt-1">输入消息，AI 助手为你解答</p>
            </div>
          )}
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] px-3 py-2 rounded-lg text-sm ${
                  msg.role === 'user'
                    ? 'bg-white dark:bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-color)]'
                    : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                }`}
              >
                {msg.role === 'assistant' ? (
                  <>
                    <div className="markdown-body">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                    </div>
                    <div className="flex justify-end mt-1 relative">
                      {saveMenuMsgId === msg.id ? (
                        <div className="flex items-center gap-1 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-md p-1 shadow-lg">
                          {(['txt', 'docx', 'pdf'] as const).map((fmt) => (
                            <button
                              key={fmt}
                              onClick={() => handleSaveAIFile(msg.id, msg.content, fmt)}
                              className="px-2 py-0.5 text-[10px] rounded hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] transition-colors"
                            >
                              {fmt === 'docx' ? 'Word' : fmt.toUpperCase()}
                            </button>
                          ))}
                          <button
                            onClick={() => setSaveMenuMsgId(null)}
                            className="px-1 py-0.5 text-[10px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setSaveMenuMsgId(msg.id)}
                          className="flex items-center gap-1 text-[10px] text-[var(--text-tertiary)] hover:text-[var(--accent)] transition-colors"
                          title="保存为文件"
                        >
                          <Save size={12} /> 保存
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                )}
              </div>
            </div>
          ))}
          {isStreaming && streamingContent && (
            <div className="flex justify-start">
              <div className="max-w-[85%] px-3 py-2 rounded-lg text-sm bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                <div className="markdown-body">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{streamingContent}</ReactMarkdown>
                </div>
              </div>
            </div>
          )}
          {isStreaming && !streamingContent && (
            <div className="flex justify-start">
              <div className="px-3 py-2 rounded-lg text-sm bg-[var(--bg-tertiary)]">
                <span className="inline-flex gap-1">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-bounce" style={{ animationDelay: '300ms' }} />
                </span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Attachments preview */}
        {attachments.length > 0 && (
          <div className="px-3 pt-2 flex flex-wrap gap-1.5">
            {attachments.map((att, idx) => (
              <div key={idx} className="flex items-center gap-1 px-2 py-1 rounded bg-[var(--bg-tertiary)] text-xs text-[var(--text-secondary)]">
                <Paperclip size={12} />
                <span className="max-w-[150px] truncate">{att.fileName}</span>
                <button onClick={() => removeAttachment(idx)} className="text-[var(--text-tertiary)] hover:text-red-500">
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="p-2 border-t border-[var(--border-color)]">
          <div className="flex items-end gap-1 bg-[var(--bg-tertiary)] rounded-lg px-2 py-1">
            <button className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--accent)] transition-colors" title="语音输入">
              <Mic size={16} />
            </button>
            <button
              onClick={handleFileUpload}
              className="p-1.5 text-[var(--text-tertiary)] hover:text-[var(--accent)] transition-colors"
              title="上传文件/图片"
            >
              <Image size={16} />
            </button>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="输入消息... (Enter 发送)"
              rows={1}
              className="flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none resize-none py-1.5 placeholder:text-[var(--text-tertiary)]"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isStreaming}
              className="p-1.5 text-[var(--accent)] hover:text-[var(--accent-hover)] disabled:text-[var(--text-tertiary)] transition-colors"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
