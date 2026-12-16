"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.transcribeImage = exports.transcribePdf = void 0;
const generative_ai_1 = require("@google/generative-ai");
const fs_1 = __importDefault(require("fs"));
const pdf_parse_1 = __importDefault(require("pdf-parse"));
const data_1 = require("../helpers/data");
const responseParser_1 = require("../helpers/responseParser");
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
class ProcessingError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}
// Resolve configuration per request so the server and Excel workflow can run without a key.
function getModel() {
    const key = process.env.GEMINI_API_KEY;
    if (!key)
        throw new ProcessingError(503, 'Invoice extraction is not configured. Set GEMINI_API_KEY in backend/.env.');
    return new generative_ai_1.GoogleGenerativeAI(key).getGenerativeModel({
        model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
    }, { timeout: 60000 });
}
function sendError(res, error) {
    if (error instanceof ProcessingError) {
        res.status(error.status).json({ message: error.message });
        return;
    }
    // Do not expose API keys, raw model responses or invoice contents in logs or errors.
    const status = error === null || error === void 0 ? void 0 : error.status;
    console.error('Invoice extraction failed', status || 'processing error');
    if (status === 429)
        res.status(429).json({ message: 'AI service rate limit reached. Try again later.' });
    else if (status === 401 || status === 403 || status === 404)
        res.status(503).json({ message: 'AI service configuration or model access is invalid.' });
    else if (error instanceof Error && /timeout|abort/i.test(error.message))
        res.status(504).json({ message: 'AI request timed out.' });
    else
        res.status(502).json({ message: 'Could not extract invoice data. Check the document and AI service configuration.' });
}
async function cleanUp(filePath) {
    if (!filePath)
        return;
    try {
        await fs_1.default.promises.unlink(filePath);
    }
    catch (error) {
        if (error.code !== 'ENOENT')
            console.error('Temporary upload cleanup failed');
    }
}
function parseResult(text) {
    try {
        return (0, responseParser_1.parseInvoiceResponse)(text);
    }
    catch (_a) {
        throw new ProcessingError(422, 'The AI did not return valid invoice data. Try a clearer invoice.');
    }
}
const transcribePdf = async (req, res) => {
    var _a;
    try {
        if (!req.file)
            throw new ProcessingError(400, 'No file uploaded');
        const buffer = await fs_1.default.promises.readFile(req.file.path);
        if (req.file.mimetype !== 'application/pdf' || !buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
            throw new ProcessingError(415, 'Please upload a valid PDF file');
        }
        const model = getModel();
        let text = '';
        try {
            text = (await (0, pdf_parse_1.default)(buffer)).text.trim();
        }
        catch (_b) {
            throw new ProcessingError(422, 'Could not read this PDF. It may be damaged or password protected.');
        }
        // Scanned PDFs have little or no extractable text; pass the document itself to Gemini.
        const result = text.length > 20
            ? await model.generateContent(`${data_1.extractDataPrompt}\n\nDOCUMENT TEXT:\n${text}`)
            : await model.generateContent([{ text: data_1.extractDataPrompt }, { inlineData: { data: buffer.toString('base64'), mimeType: 'application/pdf' } }]);
        res.json(parseResult(result.response.text()));
    }
    catch (error) {
        sendError(res, error);
    }
    finally {
        await cleanUp((_a = req.file) === null || _a === void 0 ? void 0 : _a.path);
    }
};
exports.transcribePdf = transcribePdf;
const transcribeImage = async (req, res) => {
    var _a;
    try {
        if (!req.file)
            throw new ProcessingError(400, 'No file uploaded');
        if (req.file.size > MAX_IMAGE_SIZE)
            throw new ProcessingError(413, 'Maximum image size is 4 MB');
        if (!IMAGE_TYPES.includes(req.file.mimetype))
            throw new ProcessingError(415, 'Supported image types: JPEG, PNG and WebP');
        const buffer = await fs_1.default.promises.readFile(req.file.path);
        const mime = req.file.mimetype;
        const valid = mime === 'image/jpeg' ? buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
            : mime === 'image/png' ? buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
                : buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP';
        if (!valid)
            throw new ProcessingError(415, 'Image contents do not match the file type');
        const result = await getModel().generateContent([
            { text: data_1.extractDataPrompt },
            { inlineData: { data: buffer.toString('base64'), mimeType: mime } },
        ]);
        res.json(parseResult(result.response.text()));
    }
    catch (error) {
        sendError(res, error);
    }
    finally {
        await cleanUp((_a = req.file) === null || _a === void 0 ? void 0 : _a.path);
    }
};
exports.transcribeImage = transcribeImage;
