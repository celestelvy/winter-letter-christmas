const DB_NAME = 'GalaxyTreePhotosDB';
const STORE_NAME = 'photos';
const DB_VERSION = 1;

/** Keep a high-resolution sRGB master, crop before resizing, and never upscale. */
export async function normalizeImageFile(file, { maxSide = 2048, quality = 0.94, maxBytes = 2 * 1024 * 1024, square = false } = {}) {
  if (!file || !file.size) throw new Error('图片文件为空');
  if (file.size > 50 * 1024 * 1024) throw new Error('单张图片请控制在 50 MB 以内');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error('无法读取这张图片，请使用 JPG、PNG 或 WebP'); });
    const originalWidth = image.naturalWidth;
    const originalHeight = image.naturalHeight;
    const side = Math.min(originalWidth, originalHeight);
    let source = image;
    let sourceWidth = square ? side : originalWidth;
    let sourceHeight = square ? side : originalHeight;
    let sx = square ? (originalWidth - side) / 2 : 0;
    let sy = square ? (originalHeight - side) / 2 : 0;
    const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
    let width = Math.max(1, Math.round(sourceWidth * scale));
    let height = Math.max(1, Math.round(sourceHeight * scale));
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
    if (!ctx) throw new Error('无法创建图片画布');
    // A high-quality intermediate prevents fine detail from aliasing during large reductions.
    if (sourceWidth > width * 2 || sourceHeight > height * 2) {
      const stage = document.createElement('canvas'); stage.width = width * 2; stage.height = height * 2;
      const stageCtx = stage.getContext('2d', { colorSpace: 'srgb' });
      stageCtx.imageSmoothingEnabled = true; stageCtx.imageSmoothingQuality = 'high';
      stageCtx.fillStyle = '#f2eddf'; stageCtx.fillRect(0, 0, stage.width, stage.height);
      stageCtx.drawImage(source, sx, sy, sourceWidth, sourceHeight, 0, 0, stage.width, stage.height);
      source = stage; sourceWidth = stage.width; sourceHeight = stage.height; sx = 0; sy = 0;
    }
    let jpegQuality = quality;
    while (true) {
      canvas.width = width; canvas.height = height;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#f2eddf'; ctx.fillRect(0, 0, width, height);
      ctx.drawImage(source, sx, sy, sourceWidth, sourceHeight, 0, 0, width, height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', jpegQuality));
      if (!blob) throw new Error('图片处理失败，请重试');
      if (blob.size <= maxBytes) {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('图片读取失败')); reader.readAsDataURL(blob);
        });
        return { dataUrl, width, height, originalWidth, originalHeight, bytes: blob.size };
      }
      if (jpegQuality > 0.70) jpegQuality = Math.max(0.70, jpegQuality - 0.08);
      else {
        if (Math.max(width, height) <= 64) throw new Error('无法将照片压缩到分享大小');
        width = Math.max(1, Math.floor(width * 0.8)); height = Math.max(1, Math.floor(height * 0.8)); jpegQuality = quality;
      }
    }
  } finally { URL.revokeObjectURL(url); }
}

export class PhotoStore {
  constructor() {
    this.db = null;
    this.memory = [];
  }

  async init() {
    if (!('indexedDB' in window)) return;
    try {
      this.db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('IndexedDB unavailable, using in-memory store:', err);
      this.db = null;
    }
  }

  async getAll() {
    if (!this.db) return [...this.memory];
    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([...this.memory]);
      } catch {
        resolve([...this.memory]);
      }
    });
  }

  async add(item) {
    this.memory.push(item);
    if (!this.db) return;
    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async remove(id) {
    this.memory = this.memory.filter((p) => p.id !== id);
    if (!this.db) return;
    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async clear() {
    this.memory = [];
    if (!this.db) return;
    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}
