/**
 * NETLIFY FUNCTION: POST /api/lead
 * Lưu yêu cầu đăng ký học / tư vấn hợp tác vào Supabase contact_leads
 * và tự động gửi thông báo tức thì về Telegram quản trị AIUNI.
 */

const { jsonResponse, parseBody, isSupabaseConfigured, sbRest, notifyOwnerTelegram } = require('./_lib/supabase.cjs');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse(200, '');
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Chỉ chấp nhận POST' });

  const { fullName, org, phone, topic, message, sourcePage } = parseBody(event);
  if (!fullName || !phone) {
    return jsonResponse(400, { error: 'Vui lòng điền đầy đủ họ tên và số điện thoại/Zalo.' });
  }

  let savedToDb = false;
  if (isSupabaseConfigured()) {
    try {
      await sbRest('contact_leads', {
        method: 'POST',
        body: {
          full_name: String(fullName).trim(),
          organization: String(org || 'Cá nhân / Học viên AIUNI').trim(),
          phone_zalo: String(phone).trim(),
          topic: String(topic || 'Tư vấn khóa học AIUNI').trim(),
          message: String(message || '').trim(),
          status: 'new',
          source_page: String(sourcePage || 'aiuni.edu.vn')
        }
      });
      savedToDb = true;
    } catch (err) {
      console.error('Save lead error:', err.message);
    }
  }

  await notifyOwnerTelegram(
    `🔔 <b>ĐĂNG KÝ / LIÊN HỆ MỚI TỪ AIUNI.EDU.VN</b>\n\n` +
    `👤 <b>Họ tên:</b> ${fullName}\n` +
    `🏢 <b>Đơn vị:</b> ${org || 'Cá nhân'}\n` +
    `📞 <b>SĐT / Zalo:</b> <code>${phone}</code>\n` +
    `🎓 <b>Chủ đề:</b> ${topic || 'Tư vấn AIUNI'}\n` +
    `📝 <b>Ghi chú:</b> ${message || '(Không có)'}\n\n` +
    `👉 Mở quản trị: https://aiuni.edu.vn/admin`
  );

  return jsonResponse(200, { ok: true, savedToDb });
};
