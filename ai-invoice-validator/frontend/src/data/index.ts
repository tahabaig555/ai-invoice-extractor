const BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const urls = {
  transcribePdf: `${BASE_URL}${import.meta.env.VITE_TRANSCRIBE_PDF_URL || '/api/transcribe/pdf'}`,
  transcribeImage: `${BASE_URL}${import.meta.env.VITE_TRANSCRIBE_IMAGE_URL || '/api/transcribe/image'}`,
};
export default urls;
