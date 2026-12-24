import fs from 'fs/promises';
import path from 'path';
import { NextFunction, Request, Response } from 'express';
import { generateRandomToken } from '../utils/crypto.js';

export interface FileStore {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
}

const root = () => path.resolve(process.cwd(), 'uploads');

// Local Node default; the Worker swaps in R2 at boot.
let store: FileStore = {
  async put(key, body) {
    const file = path.join(root(), key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, body);
  },
  get: (key) => fs.readFile(path.join(root(), key)).catch(() => null),
};

export function setFileStore(next: FileStore): void {
  store = next;
}

/** Runs after multer.memoryStorage(); sets req.file.path to the stored key. */
export function persistUpload(prefix: string) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (req.file) {
        const ext = path.extname(req.file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
        const key = `${prefix}/${Date.now()}_${generateRandomToken(6)}${ext}`;
        await store.put(key, req.file.buffer, req.file.mimetype);
        req.file.path = key;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export async function sendStoredFile(res: Response, key: string, name: string): Promise<void> {
  const body = await store.get(key);
  if (!body) {
    res.status(404).json({ error: 'Attachment not found.' });
    return;
  }
  res.attachment(name);
  res.send(body);
}
