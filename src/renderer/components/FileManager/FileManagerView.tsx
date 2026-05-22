import React, { useEffect, useState } from 'react';
import { FolderOpen, File, Search, ArrowLeft, Trash2, Sparkles, ChevronDown, ChevronRight } from 'lucide-react';
import type { FileEntry } from '../../../main/file-manager';
import type { AIFile } from '../../../main/ipc-handlers';

export default function FileManagerView() {
  const [aiFiles, setAIFiles] = useState<AIFile[]>([]);
  const [selectedAIFile, setSelectedAIFile] = useState<string | null>(null);
  const [previewContent, setPreviewContent] = useState<string | null>(null);
  const [showLocalFiles, setShowLocalFiles] = useState(false);

  // Local file browser state
  const [currentPath, setCurrentPath] = useState('');
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadAIFiles();
  }, []);

  const loadAIFiles = async () => {
    try {
      const result = await window.electronAPI.listAIFiles();
      setAIFiles(result);
    } catch {}
  };

  const handleAIFileClick = async (f: AIFile) => {
    setSelectedAIFile(f.filePath);
    try {
      const r = await window.electronAPI.readFile(f.filePath);
      setPreviewContent(r.content);
    } catch {
      setPreviewContent('[无法读取文件]');
    }
  };

  const loadFiles = async (dirPath: string) => {
    setLoading(true);
    try {
      const entries = await window.electronAPI.listFiles(dirPath);
      setFiles(entries);
      setCurrentPath(dirPath);
    } catch {
      setFiles([]);
    }
    setLoading(false);
  };

  const initLocalFiles = () => {
    if (!showLocalFiles) {
      const homeDir = 'C:\\Users\\小讯';
      setCurrentPath(homeDir);
      loadFiles(homeDir);
    }
    setShowLocalFiles(!showLocalFiles);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    try {
      const results = await window.electronAPI.searchFiles(searchQuery);
      setSearchResults(results);
    } catch {
      setSearchResults([]);
    }
  };

  const handleFileClick = (file: FileEntry) => {
    if (file.isDirectory) {
      loadFiles(file.path);
      setSearchQuery('');
      setSearchResults([]);
    } else {
      setSelectedAIFile(file.path);
      if (['.txt', '.md', '.json', '.js', '.ts', '.py', '.css', '.html', '.xml', '.yaml', '.yml', '.log', '.env', '.gitignore'].includes(file.extension)) {
        window.electronAPI.readFile(file.path).then((r) => setPreviewContent(r.content));
      } else {
        setPreviewContent('[二进制文件或无法预览的格式]');
      }
    }
  };

  const handleDelete = async (filePath: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await window.electronAPI.deleteFile(filePath);
    loadFiles(currentPath);
  };

  const parentPath = currentPath.split('\\').slice(0, -1).join('\\');
  const displayFiles = searchResults.length > 0 ? searchResults : files;

  return (
    <div className="flex flex-col h-full">
      {/* AI Files - Main Section */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-3 py-2 flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] border-b border-[var(--border-color)] shrink-0">
          <Sparkles size={14} className="text-[var(--accent)]" />
          AI 生成文件
          <span className="text-[10px] text-[var(--text-tertiary)] ml-1">({aiFiles.length})</span>
        </div>

        {aiFiles.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-[var(--text-tertiary)]">
            <Sparkles size={28} className="mb-2 opacity-40" />
            <p className="text-xs">暂无 AI 生成的文件</p>
            <p className="text-[10px] mt-0.5">在对话中点击 AI 回复下方的「保存」按钮</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            {aiFiles.map((f) => (
              <div
                key={f.id}
                onClick={() => handleAIFileClick(f)}
                className={`flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-[var(--bg-secondary)] text-xs border-b border-[var(--border-color)] border-opacity-50 ${
                  selectedAIFile === f.filePath ? 'bg-[var(--bg-tertiary)]' : ''
                }`}
              >
                <File size={14} className="text-[var(--accent)] shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="truncate text-[var(--text-primary)]">{f.fileName}</p>
                  <p className="text-[10px] text-[var(--text-tertiary)]">
                    {new Date(f.createdAt).toLocaleString('zh-CN')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Preview */}
        {previewContent && selectedAIFile && (
          <div className="h-1/3 border-t border-[var(--border-color)] shrink-0 overflow-y-auto">
            <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--bg-secondary)] sticky top-0">
              <span className="text-xs text-[var(--text-secondary)] truncate">{selectedAIFile.split('\\').pop()}</span>
              <button
                onClick={() => { setSelectedAIFile(null); setPreviewContent(null); }}
                className="text-[10px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              >
                关闭
              </button>
            </div>
            <pre className="text-xs text-[var(--text-primary)] p-3 whitespace-pre-wrap">{previewContent}</pre>
          </div>
        )}
      </div>

      {/* Local Files - Collapsible */}
      <div className="border-t border-[var(--border-color)] shrink-0">
        <button
          onClick={initLocalFiles}
          className="w-full flex items-center gap-1.5 px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] transition-colors"
        >
          {showLocalFiles ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <FolderOpen size={14} />
          本地文件
        </button>

        {showLocalFiles && (
          <div className="h-40 flex flex-col border-t border-[var(--border-color)]">
            {/* Search */}
            <div className="flex items-center gap-1 px-2 py-1.5 border-b border-[var(--border-color)]">
              <div className="relative flex-1">
                <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]" />
                <input
                  type="text"
                  placeholder="搜索文件..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  className="w-full pl-6 pr-2 py-1 text-xs rounded-md border border-[var(--border-color)] bg-[var(--bg-primary)] text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>
            {/* Breadcrumb */}
            <div className="flex items-center gap-1 px-2 py-0.5 text-[10px] text-[var(--text-tertiary)] border-b border-[var(--border-color)]">
              {parentPath && parentPath !== currentPath && (
                <button onClick={() => loadFiles(parentPath)} className="hover:text-[var(--accent)]">
                  <ArrowLeft size={12} />
                </button>
              )}
              <span className="truncate">{currentPath}</span>
            </div>
            {/* File list */}
            <div className="flex-1 overflow-y-auto">
              {loading ? (
                <div className="text-center py-4 text-[10px] text-[var(--text-tertiary)]">加载中...</div>
              ) : (
                displayFiles.map((file) => (
                  <div
                    key={file.path}
                    onClick={() => handleFileClick(file)}
                    className="flex items-center gap-1.5 px-2 py-1 cursor-pointer hover:bg-[var(--bg-secondary)] text-[11px]"
                  >
                    {file.isDirectory ? (
                      <FolderOpen size={14} className="text-yellow-500 shrink-0" />
                    ) : (
                      <File size={14} className="text-[var(--text-tertiary)] shrink-0" />
                    )}
                    <span className="truncate flex-1">{file.name}</span>
                    <span className="text-[10px] text-[var(--text-tertiary)]">
                      {file.isDirectory ? '' : formatSize(file.size)}
                    </span>
                    <button onClick={(e) => handleDelete(file.path, e)} className="opacity-0 hover:opacity-100 p-0.5 text-[var(--text-tertiary)] hover:text-red-500">
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
