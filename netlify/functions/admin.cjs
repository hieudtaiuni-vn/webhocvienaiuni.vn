/**
 * NETLIFY FUNCTION: POST /api/admin
 * Cổng quản trị bảo mật cho Mobile PWA (/admin) của AIUNI (aiuni.edu.vn):
 * - login: xác thực ADMIN_PASSWORD -> cấp Bearer Token 7 ngày
 * - dashboard: tải toàn bộ articles, press_items, gallery_events, contact_leads
 * - save_article / delete_article
 * - save_press / delete_press
 * - save_gallery / delete_gallery
 * - update_lead_status
 * - upload_image: nhận ảnh base64 đã nén WebP từ điện thoại -> Supabase Storage CDN
 * - ai_format: dùng Gemini tự biên tập bài viết AIUNI hoặc trích xuất link báo chí
 */

const {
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
  callGeminiJson
} = require('./_lib/supabase.cjs');

const CATEGORY_MAP = {
  'xu-huong': 'Xu hướng Công nghệ',
  'dao-tao': 'Đào tạo & Chuyển đổi số',
  'meo-ai': 'Mẹo Công nghệ',
  'su-nghiep': 'Sự nghiệp & AI'
};

async function fetchUrlPreviewText(url) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AIUNICMSBot/1.0)' }
    });
    if (!res.ok) return `URL: ${url}`;
    const html = await res.text();
    const title = (html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1] || '';
    const desc = (html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) || [])[1] || '';
    const site = (html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i) || [])[1] || '';
    return `URL: ${url}\nSite: ${site}\nTitle: ${title}\nDescription: ${desc}`;
  } catch {
    return `URL: ${url}`;
  }
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse(200, '');
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Chỉ chấp nhận POST' });

  const { action, payload = {} } = parseBody(event);

  // 1. LOGIN (Public)
  if (action === 'login') {
    const expected = getEnv('ADMIN_PASSWORD');
    if (!expected) {
      return jsonResponse(500, { error: 'Chưa cấu hình biến môi trường ADMIN_PASSWORD trên Netlify.' });
    }
    if (String(payload.password || '') !== expected) {
      return jsonResponse(401, { error: 'Mật khẩu quản trị không chính xác.' });
    }
    return jsonResponse(200, {
      ok: true,
      token: signAdminToken(),
      supabaseConfigured: isSupabaseConfigured()
    });
  }

  // Require valid admin token for all other actions
  if (!verifyAdminToken(event)) {
    return jsonResponse(401, { error: 'Phiên đăng nhập hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.' });
  }

  try {
    // 2. AI AUTO-FORMATTER
    if (action === 'ai_format') {
      const { mode = 'article', rawText = '', url = '' } = payload;

      if (mode === 'press') {
        const meta = url ? await fetchUrlPreviewText(url) : rawText;
        const prompt = `Bạn là trợ lý biên tập truyền thông của Học viện Công nghệ AIUNI (aiuni.edu.vn).
Từ thông tin bài báo sau, hãy trích xuất JSON chuẩn (chỉ trả về JSON):
${meta}
${rawText ? `\nGhi chú thêm: ${rawText}` : ''}

Schema JSON bắt buộc:
{
  "type": "gov" hoặc "press" ("gov" nếu là Cổng TTĐT Đảng/UBND/Sở/Bộ, "press" nếu là báo chí/đài truyền hình),
  "source_name": "Tên cơ quan báo chí hoặc Cổng TTĐT chính xác",
  "title": "Tiêu đề bài báo sắc nét bằng tiếng Việt",
  "category": "Tên chuyên mục ngắn gọn",
  "category_slug": "binh-dan-hoc-vu" hoặc "ai-first" hoặc "nen-tang",
  "badge": "Emoji + nhãn ngắn (ví dụ: 📰 Báo Nhân Dân hoặc 🏛️ Bộ KH&CN)",
  "summary": "Tóm tắt chính xác 2 câu, trang trọng, trung thực, không bịa số liệu"
}`;
        const result = await callGeminiJson(prompt);
        return jsonResponse(200, { ok: true, result });
      }

      const prompt = `Bạn là biên tập viên chuyên môn cho website chính thức của Học viện Công nghệ AIUNI (aiuni.edu.vn).
Hãy biên tập ghi chú ngắn sau thành một bài viết chuyên nghiệp, súc tích, thực chiến, chuẩn văn phong tiếng Việt (không bịa số liệu chưa có trong ghi chú):

GHI CHÚ TỪ ĐIỆN THOẠI:
${rawText}

Trả về đúng JSON theo schema:
{
  "title": "Tiêu đề bài viết ấn tượng, rõ giá trị",
  "category_slug": "xu-huong" hoặc "dao-tao" hoặc "meo-ai" hoặc "su-nghiep",
  "excerpt": "Đoạn tóm tắt 1-2 câu súc tích (dưới 220 ký tự)",
  "tags": ["AIUNI", "Generative AI", "Chuyển đổi số"],
  "read_time": "4 phút đọc",
  "content_md": "Nội dung bài viết định dạng Markdown có 2-3 mục ###, gạch đầu dòng - rõ ràng và 1 câu trích dẫn > đại diện Học viện AIUNI"
}`;
      const result = await callGeminiJson(prompt);
      result.category = CATEGORY_MAP[result.category_slug] || 'Xu hướng Công nghệ';
      result.slug = slugifyVi(result.title);
      return jsonResponse(200, { ok: true, result });
    }

    if (!isSupabaseConfigured()) {
      return jsonResponse(503, { error: 'Chưa cấu hình SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY trên Netlify.' });
    }

    // 3. DASHBOARD FETCH
    if (action === 'dashboard') {
      const [articles, press, gallery, leads] = await Promise.all([
        sbRest('articles?order=published_at.desc&limit=100'),
        sbRest('press_items?order=sort_order.asc,published_at.desc&limit=150'),
        sbRest('gallery_events?order=sort_order.asc,created_at.desc&limit=60'),
        sbRest('contact_leads?order=created_at.desc&limit=100')
      ]);
      return jsonResponse(200, { ok: true, articles, press, gallery, leads });
    }

    // 4. IMAGE UPLOAD
    if (action === 'upload_image') {
      const { dataUrl, folder = 'posts', altText = '' } = payload;
      const m = String(dataUrl || '').match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
      if (!m) return jsonResponse(400, { error: 'Định dạng ảnh không hợp lệ.' });
      const contentType = m[1];
      const ext = contentType.includes('webp') ? 'webp' : contentType.includes('png') ? 'png' : 'jpg';
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 4 * 1024 * 1024) {
        return jsonResponse(413, { error: 'Ảnh vượt quá 4MB sau khi nén.' });
      }
      const uploaded = await uploadBufferToStorage(buf, { folder, ext, contentType, altText });
      return jsonResponse(200, { ok: true, ...uploaded });
    }

    // 5. ARTICLES CRUD
    if (action === 'save_article') {
      const catSlug = payload.category_slug || 'xu-huong';
      const slug = payload.slug ? slugifyVi(payload.slug) : slugifyVi(payload.title);
      const md = payload.content_md || '';
      const row = {
        slug,
        title: String(payload.title || '').trim(),
        category: payload.category || CATEGORY_MAP[catSlug] || 'Xu hướng Công nghệ',
        category_slug: catSlug,
        date_display: payload.date_display || formatVnToday(),
        excerpt: String(payload.excerpt || '').trim(),
        content_md: md,
        content_html: payload.content_html || markdownToHtml(md),
        cover_url: payload.cover_url || DEFAULT_COVER,
        tags: Array.isArray(payload.tags)
          ? payload.tags
          : String(payload.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
        author: payload.author || 'Ban Học thuật AIUNI',
        author_role: payload.author_role || 'Học viện Công nghệ AIUNI',
        read_time: payload.read_time || '5 phút đọc',
        status: payload.status || 'published',
        updated_at: new Date().toISOString()
      };
      if (!row.title) return jsonResponse(400, { error: 'Tiêu đề bài viết không được để trống.' });

      if (payload.id) {
        const updated = await sbRest(`articles?id=eq.${encodeURIComponent(payload.id)}`, {
          method: 'PATCH',
          body: row,
          prefer: 'return=representation'
        });
        return jsonResponse(200, { ok: true, item: updated?.[0] || row });
      }
      row.published_at = new Date().toISOString();
      const inserted = await sbRest('articles?on_conflict=slug', {
        method: 'POST',
        body: row,
        prefer: 'resolution=merge-duplicates,return=representation'
      });
      return jsonResponse(200, { ok: true, item: inserted?.[0] || row });
    }

    if (action === 'delete_article') {
      await sbRest(`articles?id=eq.${encodeURIComponent(payload.id)}`, { method: 'DELETE' });
      return jsonResponse(200, { ok: true });
    }

    if (action === 'toggle_article_status') {
      const nextStatus = payload.status === 'published' ? 'published' : 'draft';
      await sbRest(`articles?id=eq.${encodeURIComponent(payload.id)}`, {
        method: 'PATCH',
        body: { status: nextStatus, updated_at: new Date().toISOString() }
      });
      return jsonResponse(200, { ok: true, status: nextStatus });
    }

    // 6. PRESS CRUD
    if (action === 'save_press') {
      const row = {
        type: payload.type === 'gov' ? 'gov' : 'press',
        source_name: String(payload.source_name || '').trim(),
        title: String(payload.title || '').trim(),
        category: String(payload.category || 'Truyền thông AIUNI').trim(),
        category_slug: payload.category_slug || 'ai-first',
        url: String(payload.url || '').trim(),
        badge: String(payload.badge || '📰 Báo chí').trim(),
        summary: String(payload.summary || '').trim(),
        sort_order: Number(payload.sort_order ?? 0),
        status: payload.status || 'published',
        published_at: new Date().toISOString()
      };
      if (!row.title || !row.url) return jsonResponse(400, { error: 'Thiếu tiêu đề hoặc đường dẫn bài báo.' });

      if (payload.id) {
        const updated = await sbRest(`press_items?id=eq.${encodeURIComponent(payload.id)}`, {
          method: 'PATCH',
          body: row,
          prefer: 'return=representation'
        });
        return jsonResponse(200, { ok: true, item: updated?.[0] || row });
      }
      row.ext_id = `press-${slugifyVi(row.title).slice(0, 36)}-${Date.now().toString(36)}`;
      const inserted = await sbRest('press_items', {
        method: 'POST',
        body: row,
        prefer: 'return=representation'
      });
      return jsonResponse(200, { ok: true, item: inserted?.[0] || row });
    }

    if (action === 'delete_press') {
      await sbRest(`press_items?id=eq.${encodeURIComponent(payload.id)}`, { method: 'DELETE' });
      return jsonResponse(200, { ok: true });
    }

    // 7. GALLERY CRUD
    if (action === 'save_gallery') {
      const bullets = Array.isArray(payload.bullets)
        ? payload.bullets
        : String(payload.bullets || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const row = {
        title: String(payload.title || '').trim(),
        subtitle: String(payload.subtitle || '').trim(),
        kicker: String(payload.kicker || 'HOẠT ĐỘNG AIUNI').trim(),
        back_title: String(payload.back_title || payload.title || '').trim(),
        back_desc: String(payload.back_desc || '').trim(),
        bullets,
        event_time: String(payload.event_time || formatVnToday()).trim(),
        image_url: String(payload.image_url || '').trim(),
        sort_order: Number(payload.sort_order ?? 0),
        status: payload.status || 'published'
      };
      if (!row.title || !row.image_url) return jsonResponse(400, { error: 'Thiếu tiêu đề hoặc ảnh sự kiện.' });

      if (payload.id) {
        const updated = await sbRest(`gallery_events?id=eq.${encodeURIComponent(payload.id)}`, {
          method: 'PATCH',
          body: row,
          prefer: 'return=representation'
        });
        return jsonResponse(200, { ok: true, item: updated?.[0] || row });
      }
      row.ext_key = `event-${Date.now().toString(36)}`;
      const inserted = await sbRest('gallery_events', {
        method: 'POST',
        body: row,
        prefer: 'return=representation'
      });
      return jsonResponse(200, { ok: true, item: inserted?.[0] || row });
    }

    if (action === 'delete_gallery') {
      await sbRest(`gallery_events?id=eq.${encodeURIComponent(payload.id)}`, { method: 'DELETE' });
      return jsonResponse(200, { ok: true });
    }

    // 8. LEAD STATUS UPDATE
    if (action === 'update_lead_status') {
      await sbRest(`contact_leads?id=eq.${encodeURIComponent(payload.id)}`, {
        method: 'PATCH',
        body: { status: payload.status }
      });
      return jsonResponse(200, { ok: true });
    }

    return jsonResponse(400, { error: `Không hỗ trợ action: ${action}` });
  } catch (err) {
    console.error('/api/admin error:', err.message);
    return jsonResponse(500, { error: err.message });
  }
};
