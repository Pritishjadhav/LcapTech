import fs from 'fs';
import { Response } from 'express';

/**
 * Serializes an uploaded Multer file for persistence:
 * - In Cloudflare Workers (memoryStorage), encodes as a data URI stored in PostgreSQL.
 * - On Node/Railway (diskStorage), preserves the local file path.
 */
export function serializeUploadedAttachment(file?: Express.Multer.File): string | null {
  if (!file) return null;
  if (file.buffer && file.buffer.length > 0) {
    const mime = file.mimetype || 'application/octet-stream';
    return `data:${mime};base64,${file.buffer.toString('base64')}`;
  }
  return file.path || null;
}

export function storedAttachmentExists(storedPath?: string | null): boolean {
  if (!storedPath) return false;
  if (storedPath.startsWith('data:')) return true;
  return fs.existsSync(storedPath);
}

export function sendStoredAttachment(
  res: Response,
  storedPath: string,
  downloadName: string
): void {
  if (storedPath.startsWith('data:')) {
    const commaIdx = storedPath.indexOf(',');
    if (commaIdx === -1) {
      res.status(404).json({ error: 'Attachment file is corrupted.' });
      return;
    }
    const header = storedPath.slice(5, commaIdx);
    const mime = header.split(';')[0] || 'application/octet-stream';
    const base64Data = storedPath.slice(commaIdx + 1);
    const buffer = Buffer.from(base64Data, 'base64');
    const safeName = downloadName.replace(/["\r\n]/g, '_');
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.send(buffer);
    return;
  }

  res.download(storedPath, downloadName);
}
