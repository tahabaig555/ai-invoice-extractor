import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { randomUUID } from 'crypto';
import { transcribePdf, transcribeImage } from '../controllers/transcribe';

const router = express.Router();
const uploads = process.env.VERCEL ? path.join(os.tmpdir(), 'invoice-uploads') : path.resolve(__dirname, '../../uploads');
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdir(uploads, { recursive: true }, error => cb(error, uploads));
  },
  filename: (_req, _file, cb) => cb(null, randomUUID()),
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0 } });

router.post('/transcribe/pdf', upload.single('file'), (req, res) => { void transcribePdf(req, res); });
router.post('/transcribe/image', upload.single('file'), (req, res) => { void transcribeImage(req, res); });
router.get('/test', (_req, res) => { res.json({ message: 'API is working' }); });
const uploadError: express.ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Maximum upload size is 10 MB' : 'Invalid file upload' });
  } else {
    res.status(500).json({ message: 'Unable to receive file' });
  }
};
router.use(uploadError);
export default router;
