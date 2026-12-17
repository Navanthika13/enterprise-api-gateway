import express from 'express';
import request from 'supertest';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseUpload, persistValidatedUpload } from '../src/middleware/upload';
import { requestContext } from '../src/middleware/requestContext';
import { errorHandler } from '../src/middleware/errorHandler';

function uploadApp() {
  const app = express();
  app.use(requestContext);
  app.post('/upload', parseUpload, persistValidatedUpload, (_req, res) => res.status(201).json(res.locals.upload));
  app.use(errorHandler);
  return app;
}

describe('Secure upload middleware', () => {
  it('accepts a content-verified image and ignores the supplied traversal filename', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'gateway-upload-'));
    const oldDirectory = process.env.UPLOAD_DIR;
    process.env.UPLOAD_DIR = directory;
    try {
      const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const response = await request(uploadApp())
        .post('/upload')
        .attach('file', pngSignature, { filename: '..\\..\\outside.png', contentType: 'image/png' })
        .expect(201);
      expect(response.body.filename).toMatch(/^[0-9a-f-]+\.png$/);
      expect((await readdir(directory))).toEqual([response.body.filename]);
    } finally {
      if (oldDirectory === undefined) delete process.env.UPLOAD_DIR;
      else process.env.UPLOAD_DIR = oldDirectory;
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('rejects unsupported declared types and content spoofing', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'gateway-upload-'));
    const oldDirectory = process.env.UPLOAD_DIR;
    process.env.UPLOAD_DIR = directory;
    try {
      const unsupported = await request(uploadApp())
        .post('/upload')
        .attach('file', Buffer.from('not an image'), { filename: 'bad.exe', contentType: 'application/octet-stream' })
        .expect(415);
      expect(unsupported.body.success).toBe(false);
      const spoofed = await request(uploadApp())
        .post('/upload')
        .attach('file', Buffer.from('not actually a png'), { filename: 'image.png', contentType: 'image/png' })
        .expect(415);
      expect(spoofed.body.message).toMatch(/content/i);
      expect(await readdir(directory)).toEqual([]);
    } finally {
      if (oldDirectory === undefined) delete process.env.UPLOAD_DIR;
      else process.env.UPLOAD_DIR = oldDirectory;
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('rejects files larger than the configured size limit', async () => {
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 1);
    oversized.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const response = await request(uploadApp())
      .post('/upload')
      .attach('file', oversized, { filename: 'large.png', contentType: 'image/png' })
      .expect(400);
    expect(response.body.message).toMatch(/upload/i);
  });
});
