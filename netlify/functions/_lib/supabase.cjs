/**
 * SHARED NETLIFY SERVERLESS HELPERS — AIUNI.EDU.VN
 * SUPABASE REST, STORAGE CDN, GEMINI AI, HMAC AUTH & TELEGRAM BOT API
 * Zero external npm dependencies (native Node 18+/22 fetch + crypto).
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const STORAGE_BUCKET = 'aiuni-media';
const DEFAULT_COVER = 'https://images.unsplash.com/photo-1677442136019-21780efad99a?q=80&w=1200&auto=format&fit=crop';

let envLoaded = false;
function loadLocalEnvOnce() {
  if (envLoaded) return;
  envLoaded = true;
  const candidates = [
    path.join(__dirname, '..', '..', '..', '.env.local'),
    path.join(process.cwd(), '.env.local')
  ];
  for (const fp of candidates) {
    try {
      if (!fs.existsSync(fp)) continue;
      const lines = fs.readFileSync(fp, 'utf-8').split(/\r?\n/);
      for (const line of lines) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
        if (m && !process.env[m[1]]) {
          process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
        }
      }
    } catch { /* ignore read-only fs */ }
  }
}

function getEnv(name, fallback = '') {
  loadLocalEnvOnce();
  return (process.env[name] || fallback).trim();
}

const CORS_HEADERS = {
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,OPTIONS,POST,PATCH,DELETE',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Content-Type': 'application/json; charset=utf-8'
};

function jsonResponse(statusCode, data, extraHeaders = {}) {
  return {
    statusCode,
    headers: { ...CORS_HEADERS, ...extraHeaders },
    body: data === undefined ? '' : JSON.stringify(data)
  };
}

function parseBody(event) {
  if (!event || !event.body) return {};
  try {
    const raw = event.isBase64Encoded
      ? Buffer.from(event.body, 'base64').toString('utf-8')
      : event.body;
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function isSupabaseConfigured() {
  return Boolean(getEnv('SUPABASE_URL') && (getEnv('SUPABASE_SERVICE_ROLE_KEY') || getEnv('SUPABASE_ANON_KEY')));
}

async function sbRest(pathAndQuery, { method = 'GET', body, useService = true, prefer } = {}) {
  const baseUrl = getEnv('SUPABASE_URL').replace(/\/$/, '');
  const key = useService
    ? (getEnv('SUPABASE_SERVICE_ROLE_KEY') || getEnv('SUPABASE_ANON_KEY'))
    : (getEnv('SUPABASE_ANON_KEY') || getEnv('SUPABASE_SERVICE_ROLE_KEY'));

  if (!baseUrl || !key) {
    throw new Error('Chưa cấu hình SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.');
  }

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json'
  };
  if (prefer) headers.Prefer = prefer;

  const res = await fetch(`${baseUrl}/rest/v1/${pathAndQuery}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const txt = await res.text();
  let json = null;
  try { json = txt ? JSON.parse(txt) : null; } catch { json = txt; }

  if (!res.ok) {
    throw new Error(`Supabase ${method} ${pathAndQuery} (${res.status}): ${typeof json === 'string' ? json : JSON.stringify(json)}`);
  }
  return json;
}

async function uploadBufferToStorage(buffer, { folder = 'uploads', ext = 'webp', contentType = 'image/webp', altText = '' } = {}) {
  const baseUrl = getEnv('SUPABASE_URL').replace(/\/$/, '');
  const key = getEnv('SUPABASE_SERVICE_ROLE_KEY');
  if (!baseUrl || !key) throw new Error('Thiếu SUPABASE_SERVICE_ROLE_KEY để tải ảnh.');

  const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
  const fileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${safeExt}`;
  const bucketPath = `${folder}/${fileName}`;

  const res = await fetch(`${baseUrl}/storage/v1/object/${STORAGE_BUCKET}/${bucketPath}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': contentType,
      'x-upsert': 'true'
    },
    body: buffer
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Upload ảnh thất bại (${res.status}): ${errText}`);
  }

  const publicUrl = `${baseUrl}/storage/v1/object/public/${STORAGE_BUCKET}/${bucketPath}`;
  const sizeKb = Math.max(1, Math.round(buffer.length / 1024));

  try {
    await sbRest('media_assets', {
      method: 'POST',
      body: { bucket_path: bucketPath, public_url: publicUrl, alt_text: altText, size_kb: sizeKb }
    });
  } catch { /* ignore non-fatal log error */ }

  return { bucketPath, publicUrl, sizeKb };
}

// ============================================================================
// STATELESS ADMIN TOKEN (HMAC-SHA256)
// ============================================================================
function getAdminSecret() {
  return getEnv('ADMIN_SECRET') || getEnv('ADMIN_PASSWORD') || 'aiuni-dev-secret';
}

function signAdminToken() {
  const payload = Buffer.from(JSON.stringify({
    role: 'admin',
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000 // 7 ngày
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', getAdminSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(event) {
  const headers = event?.headers || {};
  const auth = headers.authorization || headers.Authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getAdminSecret()).update(payload).digest('base64url');
  if (sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    return data.role === 'admin' && Number(data.exp) > Date.now();
  } catch {
    return false;
  }
}

// ============================================================================
// VIETNAMESE SLUG & MARKDOWN -> HTML
// ============================================================================
function slugifyVi(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a')
    .replace(/[èéẹẻẽêềếệểễ]/g, 'e')
    .replace(/[ìíịỉĩ]/g, 'i')
    .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
    .replace(/[ùúụủũưừứựửữ]/g, 'u')
    .replace(/[ỳýỵỷỹ]/g, 'y')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72) || `bai-viet-${Date.now()}`;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function markdownToHtml(md) {
  if (!md) return '';
  if (/<(p|h3|ul|div)\b/i.test(md)) return md;
  const lines = String(md).split(/\r?\n/);
  const out = [];
  let inList = false;

  const fmtInline = (t) => escapeHtml(t)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (inList) { out.push('</ul>'); inList = false; }
      continue;
    }
    if (line.startsWith('### ') || line.startsWith('## ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<h3>${fmtInline(line.replace(/^#{2,3}\s+/, ''))}</h3>`);
    } else if (line.startsWith('> ')) {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<blockquote><p>${fmtInline(line.slice(2))}</p><small>— Học viện Công nghệ AIUNI (aiuni.edu.vn)</small></blockquote>`);
    } else if (/^[-•*]\s+/.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${fmtInline(line.replace(/^[-•*]\s+/, ''))}</li>`);
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<p>${fmtInline(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('\n');
}

function formatVnToday() {
  const now = new Date(Date.now() + 7 * 3600 * 1000);
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = now.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

// ============================================================================
// GEMINI AI AUTO-FORMATTER
// ============================================================================
async function callGeminiJson(prompt) {
  const apiKey = getEnv('GEMINI_API_KEY');
  if (!apiKey) throw new Error('Chưa cấu hình GEMINI_API_KEY.');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.45,
        maxOutputTokens: 1600,
        responseMimeType: 'application/json'
      }
    })
  });
  if (!res.ok) throw new Error(`Gemini API lỗi (${res.status}): ${await res.text()}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const cleaned = text.replace(/^```json\s*|\s*```$/g, '').trim();
  return JSON.parse(cleaned);
}

// ============================================================================
// TELEGRAM BOT API HELPER
// ============================================================================
async function telegramApi(method, payload) {
  const token = getEnv('TELEGRAM_BOT_TOKEN');
  if (!token) return null;
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

async function notifyOwnerTelegram(text) {
  const chatId = getEnv('TELEGRAM_OWNER_CHAT_ID');
  if (!chatId || !getEnv('TELEGRAM_BOT_TOKEN')) return;
  try {
    await telegramApi('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true
    });
  } catch (err) {
    console.warn('Telegram notify warning:', err.message);
  }
}

module.exports = {
  DEFAULT_COVER,
  getEnv,
  jsonResponse,
  parseBody,
  isSupabaseConfigured,
  sbRest,
  uploadBufferToStorage,
  signAdminToken,
  verifyAdminToken,
  slugifyVi,
  markdownToHtml,
  formatVnToday,
  callGeminiJson,
  telegramApi,
  notifyOwnerTelegram
};
