import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { RequestHandler } from 'express';
import { AppError } from '../utils/AppError';

const maxBytes = Number(process.env.UPLOAD_MAX_BYTES || 5 * 1024 * 1024);
const allowedTypes = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['application/pdf', 'pdf'],
]);

function detectMimeType(buffer: Buffer): string | undefined {
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length >= pngSignature.length && buffer.subarray(0, 8).equals(pngSignature)) return 'image/png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  return undefined;
}

export const parseUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxBytes, files: 1, fields: 0 },
  fileFilter: (_req, file, callback) => {
    if (![...allowedTypes.keys()].includes(file.mimetype)) {
      callback(new AppError('Unsupported file type', 415));
      return;
    }
    callback(null, true);
  },
}).single('file');

export const persistValidatedUpload: RequestHandler = async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) throw new AppError('A file is required in the "file" field', 400);
    const detectedMime = detectMimeType(file.buffer);
    if (!detectedMime || detectedMime !== file.mimetype || !allowedTypes.has(detectedMime)) {
      throw new AppError('File content does not match an allowed file type', 415);
    }

    const filename = `${randomUUID()}.${allowedTypes.get(detectedMime)}`;
    const uploadDirectory = path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'));
    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(path.join(uploadDirectory, filename), file.buffer, { flag: 'wx', mode: 0o600 });
    res.locals.upload = { filename, mimeType: detectedMime, size: file.size };
    next();
  } catch (error) {
    next(error);
  }
};
