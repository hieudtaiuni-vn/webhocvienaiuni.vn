/**
 * NETLIFY FUNCTION: POST /api/lead
 * 1. Lưu yêu cầu đăng ký học / tư vấn hợp tác vào Supabase contact_leads
 * 2. Gửi dữ liệu sang Google Sheets Webhook (Apps Script) để:
 *    - Tự động ghi 1 dòng mới vào Google Sheet "Đăng Ký Liên Hệ & Hợp Tác — aiuni.edu.vn"
 *    - Tự động gửi Email thông báo tức thì tới hieudt.aiuni.vn@gmail.com
 * 3. Tự động gửi thông báo tức thì về Telegram quản trị AIUNI (@Aiuni_edu_vn_bot).
 */

const { jsonResponse, parseBody, isSupabaseConfigured, sbRest, notifyOwnerTelegram } = require('./_lib/supabase.cjs');

async function forwardToGoogleSheetAndEmail(payload) {
  const webhookUrl = String(process.env.GOOGLE_SHEET_WEBHOOK_URL || '').trim();
  if (!webhookUrl) return { sent: false, reason: 'missing_webhook_url' };

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* ignore */ }
    return { sent: res.ok && (!data || data.ok !== false), status: res.status, data };
  } catch (err) {
    console.error('Google Sheet webhook error:', err.message);
    return { sent: false, error: err.message };
  }
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse(200, '');
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Chỉ chấp nhận POST' });

  const { fullName, email, org, phone, topic, message, sourcePage } = parseBody(event);
  if (!fullName || (!phone && !email)) {
    return jsonResponse(400, { error: 'Vui lòng điền đầy đủ họ tên và số điện thoại/email.' });
  }

  const cleanLead = {
    fullName: String(fullName).trim(),
    email: String(email || '').trim(),
    org: String(org || 'Liên hệ / Hợp tác AIUNI').trim(),
    phone: String(phone || '').trim(),
    topic: String(topic || 'Tư vấn khóa học & Hợp tác AIUNI').trim(),
    message: String(message || '').trim(),
    sourcePage: String(sourcePage || 'aiuni.edu.vn').trim()
  };

  let savedToDb = false;
  if (isSupabaseConfigured()) {
    try {
      await sbRest('contact_leads', {
        method: 'POST',
        body: {
          full_name: cleanLead.fullName,
          organization: cleanLead.org,
          phone_zalo: cleanLead.phone || cleanLead.email,
          topic: cleanLead.topic,
          message: cleanLead.email ? `Email: ${cleanLead.email}\n${cleanLead.message}` : cleanLead.message,
          status: 'new',
          source_page: cleanLead.sourcePage
        }
      });
      savedToDb = true;
    } catch (err) {
      console.error('Save lead error:', err.message);
    }
  }

  const [sheetResult] = await Promise.all([
    forwardToGoogleSheetAndEmail(cleanLead),
    notifyOwnerTelegram(
      `🔔 <b>ĐĂNG KÝ / LIÊN HỆ MỚI TỪ ${cleanLead.sourcePage.toUpperCase()}</b>\n\n` +
      `👤 <b>Họ tên:</b> ${cleanLead.fullName}\n` +
      (cleanLead.email ? `✉️ <b>Email:</b> ${cleanLead.email}\n` : '') +
      `🏢 <b>Đơn vị / Mục:</b> ${cleanLead.org}\n` +
      `📞 <b>SĐT / Zalo:</b> <code>${cleanLead.phone || '(Không nhập)'}</code>\n` +
      `🎓 <b>Chủ đề:</b> ${cleanLead.topic}\n` +
      `📝 <b>Ghi chú:</b> ${cleanLead.message || '(Không có)'}\n\n` +
      `👉 Mở quản trị: https://aiuni.edu.vn/admin`
    )
  ]);

  return jsonResponse(200, {
    ok: true,
    savedToDb,
    savedToSheet: Boolean(sheetResult && sheetResult.sent)
  });
};
