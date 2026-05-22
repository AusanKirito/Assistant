import fs from 'fs';
import path from 'path';

export interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
  modifiedAt: string;
  extension: string;
}

export function listFiles(dirPath: string): FileEntry[] {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  return entries
    .filter(e => !e.name.startsWith('.'))
    .map(e => {
      const fullPath = path.join(dirPath, e.name);
      let size = 0;
      let modifiedAt = '';
      try {
        const stat = fs.statSync(fullPath);
        size = stat.size;
        modifiedAt = stat.mtime.toISOString();
      } catch {}
      return {
        name: e.name,
        path: fullPath,
        isDirectory: e.isDirectory(),
        size,
        modifiedAt,
        extension: e.isDirectory() ? '' : path.extname(e.name).toLowerCase(),
      };
    })
    .sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

export function searchFiles(rootPath: string, query: string): FileEntry[] {
  const results: FileEntry[] = [];
  const lowerQuery = query.toLowerCase();

  function walk(dir: string) {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const e of entries) {
        if (e.name.startsWith('.')) continue;
        const fullPath = path.join(dir, e.name);
        if (e.name.toLowerCase().includes(lowerQuery)) {
          try {
            const stat = fs.statSync(fullPath);
            results.push({
              name: e.name,
              path: fullPath,
              isDirectory: e.isDirectory(),
              size: stat.size,
              modifiedAt: stat.mtime.toISOString(),
              extension: e.isDirectory() ? '' : path.extname(e.name).toLowerCase(),
            });
          } catch {}
        }
        if (e.isDirectory() && results.length < 100) {
          walk(fullPath);
        }
      }
    } catch {}
  }

  walk(rootPath);
  return results.slice(0, 100);
}

export function readFileContent(filePath: string): string {
  return fs.readFileSync(filePath, 'utf-8');
}

export function copyFile(src: string, dest: string) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  fs.copyFileSync(src, dest);
}

export function moveFile(src: string, dest: string) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  fs.renameSync(src, dest);
}

export function deleteFile(filePath: string) {
  if (fs.statSync(filePath).isDirectory()) {
    fs.rmSync(filePath, { recursive: true, force: true });
  } else {
    fs.unlinkSync(filePath);
  }
}

export function renameFile(filePath: string, newName: string) {
  const dir = path.dirname(filePath);
  const newPath = path.join(dir, newName);
  fs.renameSync(filePath, newPath);
}
