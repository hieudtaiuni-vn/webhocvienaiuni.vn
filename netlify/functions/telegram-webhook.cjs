/**
 * NETLIFY FUNCTION: POST /api/telegram-webhook
 * Bot Telegram AI Đăng Bài 15 Giây cho Học viện Công nghệ AIUNI (aiuni.edu.vn):
 * 1) Chụp ảnh + gõ vài dòng chú thích -> Tải ảnh lên Supabase Storage CDN + Gemini biên tập bài -> Duyệt 1 chạm đăng thẳng lên aiuni.edu.vn.
 * 2) Dán 1 đường link báo chí / Cổng TTĐT -> Tự trích xuất tiêu đề, nguồn, tóm tắt -> Duyệt 1 chạm thêm vào mục Báo chí AIUNI.
 * 3) Chỉ chấp nhận đúng TELEGRAM_OWNER_CHAT_ID (bảo mật tuyệt đối).
 */

const {
  DEFAULT_COVER,
  getEnv,
  jsonResponse,
  parseBody,
  isSupabaseConfigured,
  sbRest,
  uploadBufferToStorage,
  slugifyVi,
  markdownToHtml,
  formatVnToday,
  callGeminiJson,
  telegramApi
} = require('./_lib/supabase.cjs');

const CATEGORY_MAP = {
  'xu-huong': 'Xu hướng Công nghệ',
  'dao-tao': 'Đào tạo & Chuyển đổi số',
  'meo-ai': 'Mẹo Công nghệ',
  'su-nghiep': 'Sự nghiệp & AI'
};

async function downloadTelegramPhoto(fileId) {
  const token = getEnv('TELEGRAM_BOT_TOKEN');
  const fileInfo = await telegramApi('getFile', { file_id: fileId });
  const filePath = fileInfo?.result?.file_path;
  if (!filePath) throw new Error('Không lấy được file ảnh từ Telegram.');
  const res = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
  if (!res.ok) throw new Error('Tải ảnh từ Telegram thất bại.');
  const arrBuf = await res.arrayBuffer();
  const ext = filePath.split('.').pop() || 'jpg';
  return { buffer: Buffer.from(arrBuf), ext, contentType: ext === 'png' ? 'image/png' : 'image/jpeg' };
}

async function fetchUrlSnippet(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) return `URL: ${url}`;
    const html = await res.text();
    const title = (html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1] || '';
    const desc = (html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) || [])[1] || '';
    const site = (html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i) || [])[1] || '';
    return `URL: ${url}\nSite: ${site}\nTitle: ${title}\nDesc: ${desc}`;
  } catch {
    return `URL: ${url}`;
  }
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(200, { ok: true, bot: 'AIUNI CMS Telegram Bot Ready', domain: 'https://aiuni.edu.vn' });
  }

  const ownerChatId = getEnv('TELEGRAM_OWNER_CHAT_ID');
  const update = parseBody(event);

  try {
    // =========================================================================
    // A. XỬ LÝ NÚT BẤM DUYỆT 1 CHẠM (CALLBACK QUERY)
    // =========================================================================
    if (update.callback_query) {
      const cq = update.callback_query;
      const chatId = String(cq.message?.chat?.id || '');
      if (ownerChatId && chatId !== ownerChatId) {
        await telegramApi('answerCallbackQuery', { callback_query_id: cq.id, text: 'Không có quyền truy cập.' });
        return jsonResponse(200, { ok: true });
      }

      const [cmd, draftId] = String(cq.data || '').split(':');
      const rows = await sbRest(`telegram_drafts?id=eq.${encodeURIComponent(draftId)}&limit=1`);
      const draft = rows?.[0];

      if (!draft || draft.status !== 'pending') {
        await telegramApi('answerCallbackQuery', { callback_query_id: cq.id, text: 'Bản nháp đã được xử lý trước đó.' });
        return jsonResponse(200, { ok: true });
      }

      const p = draft.payload || {};

      if (cmd === 'discard') {
        await sbRest(`telegram_drafts?id=eq.${draftId}`, { method: 'PATCH', body: { status: 'discarded' } });
        await telegramApi('answerCallbackQuery', { callback_query_id: cq.id, text: 'Đã hủy bản nháp.' });
        await telegramApi('sendMessage', { chat_id: chatId, text: '🗑️ Đã hủy bản nháp này.' });
        return jsonResponse(200, { ok: true });
      }

      if (cmd === 'pub_press') {
        await sbRest('press_items', {
          method: 'POST',
          body: {
            ext_id: `press-tg-${Date.now().toString(36)}`,
            type: p.type === 'gov' ? 'gov' : 'press',
            source_name: p.source_name,
            title: p.title,
            category: p.category || 'Truyền thông AIUNI',
            category_slug: p.category_slug || 'ai-first',
            url: p.url,
            badge: p.badge || '📰 Báo chí',
            summary: p.summary || '',
            sort_order: 0,
            status: 'published',
            published_at: new Date().toISOString()
          }
        });
        await sbRest(`telegram_drafts?id=eq.${draftId}`, { method: 'PATCH', body: { status: 'published' } });
        await telegramApi('answerCallbackQuery', { callback_query_id: cq.id, text: 'Đã thêm vào mục Báo chí AIUNI!' });
        await telegramApi('sendMessage', {
          chat_id: chatId,
          text: `✅ <b>ĐÃ ĐĂNG MỤC BÁO CHÍ – TRUYỀN THÔNG AIUNI!</b>\n📰 ${p.title}\n🔗 Xem ngay: https://aiuni.edu.vn`,
          parse_mode: 'HTML'
        });
        return jsonResponse(200, { ok: true });
      }

      if (cmd === 'pub_article' || cmd === 'draft_article') {
        const status = cmd === 'pub_article' ? 'published' : 'draft';
        await sbRest('articles?on_conflict=slug', {
          method: 'POST',
          body: {
            slug: p.slug || slugifyVi(p.title),
            title: p.title,
            category: p.category || 'Xu hướng Công nghệ',
            category_slug: p.category_slug || 'xu-huong',
            date_display: formatVnToday(),
            excerpt: p.excerpt || '',
            content_md: p.content_md || '',
            content_html: markdownToHtml(p.content_md || ''),
            cover_url: p.cover_url || DEFAULT_COVER,
            tags: p.tags || ['AIUNI', 'Chuyển đổi số'],
            author: 'Ban Học thuật AIUNI',
            author_role: 'Học viện Công nghệ AIUNI',
            read_time: p.read_time || '4 phút đọc',
            status,
            published_at: new Date().toISOString()
          },
          prefer: 'resolution=merge-duplicates'
        });

        if (status === 'published' && p.cover_url && p.cover_url.startsWith('http')) {
          await sbRest('gallery_events', {
            method: 'POST',
            body: {
              ext_key: `tg-${Date.now().toString(36)}`,
              title: p.title,
              subtitle: p.excerpt || 'Hoạt động đào tạo & chuyển giao AI thực chiến của AIUNI',
              kicker: (p.category || 'HOẠT ĐỘNG AIUNI').toUpperCase(),
              back_title: p.title,
              back_desc: p.excerpt || '',
              bullets: (p.bullets || ['✓ Triển khai thực chiến cùng Học viện Công nghệ AIUNI']).slice(0, 4),
              event_time: `${formatVnToday()} · Cập nhật từ di động`,
              image_url: p.cover_url,
              sort_order: 0,
              status: 'published'
            }
          });
        }

        await sbRest(`telegram_drafts?id=eq.${draftId}`, { method: 'PATCH', body: { status: 'published' } });
        await telegramApi('answerCallbackQuery', { callback_query_id: cq.id, text: status === 'published' ? 'Đã xuất bản lên aiuni.edu.vn!' : 'Đã lưu nháp!' });
        await telegramApi('sendMessage', {
          chat_id: chatId,
          text: status === 'published'
            ? `🚀 <b>ĐÃ XUẤT BẢN LÊN AIUNI.EDU.VN!</b>\n📝 ${p.title}\n✨ Đã tự cập nhật Khoang Tin tức & Sự kiện AIUNI.`
            : `📝 Đã lưu nháp bài viết <b>${p.title}</b>. Chỉnh sửa thêm tại https://aiuni.edu.vn/admin`,
          parse_mode: 'HTML'
        });
        return jsonResponse(200, { ok: true });
      }

      if (cmd === 'pub_gallery') {
        await sbRest('gallery_events', {
          method: 'POST',
          body: {
            ext_key: `tg-gal-${Date.now().toString(36)}`,
            title: p.title,
            subtitle: p.excerpt || 'Hoạt động chuyên môn Học viện AIUNI',
            kicker: (p.category || 'HOẠT ĐỘNG AIUNI').toUpperCase(),
            back_title: p.title,
            back_desc: p.excerpt || '',
            bullets: (p.bullets || ['✓ Đào tạo thực chiến gắn sản phẩm AIUNI']).slice(0, 4),
            event_time: formatVnToday(),
            image_url: p.cover_url || DEFAULT_COVER,
            sort_order: 0,
            status: 'published'
          }
        });
        await sbRest(`telegram_drafts?id=eq.${draftId}`, { method: 'PATCH', body: { status: 'published' } });
        await telegramApi('answerCallbackQuery', { callback_query_id: cq.id, text: 'Đã thêm ảnh sự kiện AIUNI!' });
        await telegramApi('sendMessage', { chat_id: chatId, text: `📸 <b>ĐÃ THÊM ẢNH SỰ KIỆN AIUNI!</b>\n${p.title}`, parse_mode: 'HTML' });
        return jsonResponse(200, { ok: true });
      }

      return jsonResponse(200, { ok: true });
    }

    // =========================================================================
    // B. XỬ LÝ TIN NHẮN / ẢNH / LINK BÁO TỪ ĐIỆN THOẠI
    // =========================================================================
    const msg = update.message;
    if (!msg) return jsonResponse(200, { ok: true });

    const chatId = String(msg.chat?.id || '');
    const text = (msg.text || msg.caption || '').trim();

    if (text === '/myid' || text === '/start') {
      await telegramApi('sendMessage', {
        chat_id: chatId,
        text: `🛸 <b>AIUNI CMS Telegram Bot (aiuni.edu.vn)</b>\n\n🆔 Chat ID của bạn: <code>${chatId}</code>\n\n<b>Cách đăng bài từ điện thoại (15 giây):</b>\n1️⃣ Gửi <b>Ảnh + 2 dòng ghi chú</b> → AI tự viết bài & tạo thẻ Sự kiện.\n2️⃣ Dán <b>1 đường link bài báo</b> → AI tự trích xuất thêm vào mục Báo chí.\n3️⃣ Mở trang quản trị đầy đủ: https://aiuni.edu.vn/admin`,
        parse_mode: 'HTML'
      });
      return jsonResponse(200, { ok: true });
    }

    if (ownerChatId && chatId !== ownerChatId) {
      await telegramApi('sendMessage', { chat_id: chatId, text: '⛔ Bot riêng phục vụ quản trị website aiuni.edu.vn.' });
      return jsonResponse(200, { ok: true });
    }

    if (!isSupabaseConfigured()) {
      await telegramApi('sendMessage', { chat_id: chatId, text: '⚠️ Chưa cấu hình SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY trên Netlify.' });
      return jsonResponse(200, { ok: true });
    }

    // Trường hợp 1: Chỉ dán link báo (không gửi ảnh)
    const urlMatch = text.match(/https?:\/\/[^\s]+/i);
    if (urlMatch && !msg.photo) {
      const pressUrl = urlMatch[0];
      await telegramApi('sendMessage', { chat_id: chatId, text: '🔍 Đang đọc link báo và trích xuất thông tin bằng AI...' });
      const snippet = await fetchUrlSnippet(pressUrl);
      const parsed = await callGeminiJson(`Trích xuất thông tin bài báo cho Học viện Công nghệ AIUNI (aiuni.edu.vn). Chỉ trả về JSON:
${snippet}
Ghi chú thêm: ${text}
Schema: {"type":"gov"|"press","source_name":"...","title":"...","category":"...","category_slug":"binh-dan-hoc-vu"|"ai-first"|"nen-tang","badge":"...","summary":"2 câu súc tích"}`);
      parsed.url = pressUrl;

      const saved = await sbRest('telegram_drafts', {
        method: 'POST',
        body: { chat_id: chatId, draft_type: 'press', payload: parsed, status: 'pending' },
        prefer: 'return=representation'
      });
      const draftId = saved?.[0]?.id;

      await telegramApi('sendMessage', {
        chat_id: chatId,
        text: `📰 <b>XEM TRƯỚC MỤC BÁO CHÍ AIUNI</b>\n\n<b>Nguồn:</b> ${parsed.source_name}\n<b>Nhãn:</b> ${parsed.badge}\n<b>Tiêu đề:</b> ${parsed.title}\n<b>Tóm tắt:</b> ${parsed.summary}\n🔗 ${pressUrl}`,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ Thêm vào Báo chí AIUNI', callback_data: `pub_press:${draftId}` },
            { text: '❌ Hủy', callback_data: `discard:${draftId}` }
          ]]
        }
      });
      return jsonResponse(200, { ok: true });
    }

    // Trường hợp 2: Gửi ảnh + ghi chú hoặc ghi chú ngắn
    await telegramApi('sendMessage', { chat_id: chatId, text: '✨ Đang tải ảnh lên CDN & nhờ AI biên tập bài viết chuẩn aiuni.edu.vn...' });

    let coverUrl = DEFAULT_COVER;
    if (Array.isArray(msg.photo) && msg.photo.length > 0) {
      const bestPhoto = msg.photo[msg.photo.length - 1];
      const imgData = await downloadTelegramPhoto(bestPhoto.file_id);
      const uploaded = await uploadBufferToStorage(imgData.buffer, {
        folder: 'telegram',
        ext: imgData.ext,
        contentType: imgData.contentType,
        altText: text.slice(0, 100)
      });
      coverUrl = uploaded.publicUrl;
    }

    const aiDraft = await callGeminiJson(`Bạn là biên tập viên chính thức của Học viện Công nghệ AIUNI (aiuni.edu.vn).
Từ ghi chú ngắn sau, hãy biên tập bài viết chuẩn trang aiuni.edu.vn (không bịa số liệu chưa nêu). Chỉ trả về JSON:
"${text || 'Hoạt động đào tạo và chuyển giao ứng dụng Trí tuệ nhân tạo thực chiến của Học viện Công nghệ AIUNI'}"
Schema:
{
  "title": "Tiêu đề nổi bật",
  "category_slug": "xu-huong"|"dao-tao"|"meo-ai"|"su-nghiep",
  "excerpt": "Tóm tắt 1-2 câu dưới 200 ký tự",
  "tags": ["AIUNI", "Generative AI", "Chuyển đổi số"],
  "read_time": "4 phút đọc",
  "bullets": ["✓ Ý chính 1", "✓ Ý chính 2", "✓ Ý chính 3"],
  "content_md": "Bài viết Markdown 2-3 mục ###, gạch đầu dòng -, và 1 trích dẫn >"
}`);

    aiDraft.category = CATEGORY_MAP[aiDraft.category_slug] || 'Xu hướng Công nghệ';
    aiDraft.slug = slugifyVi(aiDraft.title);
    aiDraft.cover_url = coverUrl;

    const saved = await sbRest('telegram_drafts', {
      method: 'POST',
      body: { chat_id: chatId, draft_type: 'article', payload: aiDraft, status: 'pending' },
      prefer: 'return=representation'
    });
    const draftId = saved?.[0]?.id;

    await telegramApi('sendMessage', {
      chat_id: chatId,
      text: `🛸 <b>BẢN XEM TRƯỚC BÀI VIẾT AIUNI</b>\n\n<b>Tiêu đề:</b> ${aiDraft.title}\n<b>Chuyên mục:</b> ${aiDraft.category}\n<b>Tóm tắt:</b> ${aiDraft.excerpt}\n<b>Ảnh bìa:</b> ${coverUrl !== DEFAULT_COVER ? '✅ Đã lên CDN' : 'Ảnh mặc định'}\n\nBấm nút bên dưới để xuất bản ngay lên aiuni.edu.vn:`,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [{ text: '✅ Đăng ngay lên aiuni.edu.vn (+ Sự kiện)', callback_data: `pub_article:${draftId}` }],
          [
            { text: '📸 Chỉ thêm Ảnh sự kiện', callback_data: `pub_gallery:${draftId}` },
            { text: '📝 Lưu nháp', callback_data: `draft_article:${draftId}` }
          ],
          [{ text: '❌ Hủy bỏ', callback_data: `discard:${draftId}` }]
        ]
      }
    });

    return jsonResponse(200, { ok: true });
  } catch (err) {
    console.error('Telegram webhook error:', err.message);
    return jsonResponse(200, { ok: false, error: err.message });
  }
};
