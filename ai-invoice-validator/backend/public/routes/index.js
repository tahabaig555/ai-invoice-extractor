"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const os_1 = __importDefault(require("os"));
const crypto_1 = require("crypto");
const transcribe_1 = require("../controllers/transcribe");
const router = express_1.default.Router();
const uploads = process.env.VERCEL ? path_1.default.join(os_1.default.tmpdir(), 'invoice-uploads') : path_1.default.resolve(__dirname, '../../uploads');
const storage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => {
        fs_1.default.mkdir(uploads, { recursive: true }, error => cb(error, uploads));
    },
    filename: (_req, _file, cb) => cb(null, (0, crypto_1.randomUUID)()),
});
const upload = (0, multer_1.default)({ storage, limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0 } });
router.post('/transcribe/pdf', upload.single('file'), (req, res) => { void (0, transcribe_1.transcribePdf)(req, res); });
router.post('/transcribe/image', upload.single('file'), (req, res) => { void (0, transcribe_1.transcribeImage)(req, res); });
router.get('/test', (_req, res) => { res.json({ message: 'API is working' }); });
const uploadError = (err, _req, res, _next) => {
    if (err instanceof multer_1.default.MulterError) {
        res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Maximum upload size is 10 MB' : 'Invalid file upload' });
    }
    else {
        res.status(500).json({ message: 'Unable to receive file' });
    }
};
router.use(uploadError);
exports.default = router;
