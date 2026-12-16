// Controller-level tests with mocked Gemini and PDF parser; no network or real invoice data.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
let modelResponse = '';
let modelError;
let capturedContent;
let pdfText = 'A valid invoice containing text';
const load = Module._load;
Module._load = function(id, ...args) {
  if (id === '@google/generative-ai') return { GoogleGenerativeAI: class { getGenerativeModel() { return { generateContent: async content => { capturedContent = content; if (modelError) throw modelError; return {response:{text:()=>modelResponse}}; } }; } } };
  if (id === 'dotenv') return { config:()=>{} };
  if (id === 'pdf-parse') return async () => ({text:pdfText});
  return load.call(this,id,...args);
};
const { transcribePdf, transcribeImage } = require('../backend/public/controllers/transcribe.js');
Module._load = load;
const valid = {InvoicesTab:[{serialNumber:'1'}],ProductsTab:[],CustomersTab:[]};
const temp = fs.mkdtempSync(path.join(os.tmpdir(),'invoice-tests-'));
test.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
function req(name, buffer, mimetype) {
  const file = path.join(temp,name); fs.writeFileSync(file,buffer);
  return {file:{path:file,size:buffer.length,mimetype}};
}
function response() {return {code:200,body:undefined,status(n){this.code=n;return this;},json(v){this.body=v;return this;}};}
function reset(){process.env.GEMINI_API_KEY='mock-key-not-real';modelResponse=JSON.stringify(valid);modelError=undefined;pdfText='A valid invoice containing text';capturedContent=undefined;}
const pdfBuffer=Buffer.from('%PDF-1.4\nsynthetic test');
test('missing upload returns 400',async()=>{reset();const res=response();await transcribePdf({},res);assert.equal(res.code,400);});
test('PDF success and cleanup',async()=>{reset();const r=req('success',pdfBuffer,'application/pdf'),res=response();await transcribePdf(r,res);assert.equal(res.code,200);assert.deepEqual(res.body,valid);assert.ok(capturedContent.includes(pdfText));assert.ok(!fs.existsSync(r.file.path));});
test('missing key returns clear error and cleanup',async()=>{reset();delete process.env.GEMINI_API_KEY;const r=req('nokey',pdfBuffer,'application/pdf'),res=response();await transcribePdf(r,res);assert.equal(res.code,503);assert.ok(!fs.existsSync(r.file.path));});
test('invalid PDF contents rejected',async()=>{reset();const r=req('invalid',Buffer.from('not a pdf'),'application/pdf'),res=response();await transcribePdf(r,res);assert.equal(res.code,415);assert.ok(!fs.existsSync(r.file.path));});
test('scanned PDF falls back to inline PDF input',async()=>{reset();pdfText='';const r=req('scanned',pdfBuffer,'application/pdf'),res=response();await transcribePdf(r,res);assert.equal(res.code,200);assert.equal(capturedContent[1].inlineData.mimeType,'application/pdf');});
test('invalid AI JSON rejected and temporary PDF removed',async()=>{reset();modelResponse='bad';const r=req('bad-response',pdfBuffer,'application/pdf'),res=response();await transcribePdf(r,res);assert.equal(res.code,422);assert.ok(!fs.existsSync(r.file.path));});
test('image success and cleanup',async()=>{reset();const r=req('image',Buffer.from([0xff,0xd8,0xff,0]),'image/jpeg'),res=response();await transcribeImage(r,res);assert.equal(res.code,200);assert.equal(capturedContent[1].inlineData.mimeType,'image/jpeg');assert.ok(!fs.existsSync(r.file.path));});
test('invalid image header rejected',async()=>{reset();const r=req('wrong-image',Buffer.from('bad'),'image/png'),res=response();await transcribeImage(r,res);assert.equal(res.code,415);assert.ok(!fs.existsSync(r.file.path));});
test('AI failure returns status and removes upload',async()=>{reset();modelError=Object.assign(new Error('mock rate limit'),{status:429});const r=req('rate-limit',pdfBuffer,'application/pdf'),res=response();await transcribePdf(r,res);assert.equal(res.code,429);assert.ok(!fs.existsSync(r.file.path));});
