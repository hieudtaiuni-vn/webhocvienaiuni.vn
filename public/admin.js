/**
 * MOBILE-FIRST ADMIN PWA CONTROLLER — AIUNI.EDU.VN (THEO CHUẨN WEBNASA)
 * Đăng nhập bảo mật ADMIN_PASSWORD, Nén ảnh tự động trên điện thoại (WebP < 220KB),
 * AI Auto-Formatter (Gemini), CRUD Bài viết / Báo chí / Sự kiện / Leads qua Supabase.
 */

const TOKEN_KEY = 'aiuni_cms_admin_token';
const DEFAULT_COVER = 'https://images.unsplash.com/photo-1677442136019-21780efad99a?q=80&w=600&auto=format&fit=crop';
let adminToken = localStorage.getItem(TOKEN_KEY) || '';
let demoMode = false;
let state = { articles: [], press: [], gallery: [], leads: [] };

function toast(msg, duration = 2600) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), duration);
}

async function apiAdmin(action, payload = {}) {
  const res = await fetch('/api/admin', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {})
    },
    body: JSON.stringify({ action, payload })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && action !== 'login') logout();
    throw new Error(data.error || `Lỗi máy chủ (${res.status})`);
  }
  return data;
}

function compressPhoneImage(file, maxWidth = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được ảnh từ máy.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Ảnh không hợp lệ.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
        const cw = Math.round(img.width * scale);
        const ch = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        canvas.getContext('2d').drawImage(img, 0, 0, cw, ch);
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function enterApp(isDemo) {
  demoMode = isDemo;
  document.getElementById('login-screen').style.display = 'none';
  document.getElementById('app-shell').classList.add('is-active');
  document.getElementById('banner-demo').classList.toggle('show', isDemo);
  document.getElementById('conn-status').textContent = isDemo ? 'LOCAL PREVIEW' : 'SUPABASE LIVE';
  loadDashboard();
}

function logout() {
  adminToken = '';
  localStorage.removeItem(TOKEN_KEY);
  document.getElementById('app-shell').classList.remove('is-active');
  document.getElementById('login-screen').style.display = 'flex';
}

async function loadDashboard() {
  if (demoMode) {
    renderAll();
    return;
  }

  try {
    const data = await apiAdmin('dashboard');
    state.articles = data.articles || [];
    state.press = data.press || [];
    state.gallery = data.gallery || [];
    state.leads = data.leads || [];
    renderAll();
  } catch (err) {
    toast(`⚠️ ${err.message}`, 4000);
  }
}

function renderAll() {
  document.getElementById('kpi-articles').textContent = state.articles.length;
  document.getElementById('kpi-press').textContent = state.press.length;
  document.getElementById('kpi-gallery').textContent = state.gallery.length;
  document.getElementById('kpi-leads').textContent = state.leads.filter((l) => l.status === 'new').length;

  const artList = document.getElementById('admin-articles-list');
  artList.innerHTML = state.articles.map((a) => `
    <div class="item-row">
      <img class="item-thumb" src="${a.cover_url || DEFAULT_COVER}" alt="">
      <div class="item-main">
        <div>
          <span class="pill ${a.status === 'published' ? 'pill-pub' : 'pill-draft'}">${a.status === 'published' ? 'Đã đăng' : 'Nháp'}</span>
          <small style="display:inline;">${a.category || ''} · ${a.date_display || ''}</small>
        </div>
        <strong>${a.title}</strong>
        <div class="btn-row" style="margin-top:8px;">
          <button type="button" class="btn btn-ghost" data-toggle-art="${a.id}:${a.status === 'published' ? 'draft' : 'published'}" style="min-height:34px;padding:4px 10px;font-size:12px;">${a.status === 'published' ? '🙈 Ẩn bài' : '✅ Duyệt đăng'}</button>
          <button type="button" class="btn btn-ghost" data-edit-art="${a.id}" style="min-height:34px;padding:4px 10px;font-size:12px;">✏️ Sửa</button>
          <button type="button" class="btn btn-danger" data-del-art="${a.id}" style="min-height:34px;padding:4px 10px;font-size:12px;">🗑️ Xóa</button>
        </div>
      </div>
    </div>
  `).join('') || '<p style="color:var(--muted);font-size:13px;">Chưa có bài viết nào trong Supabase.</p>';

  const pressList = document.getElementById('admin-press-list');
  pressList.innerHTML = state.press.slice(0, 40).map((p) => `
    <div class="item-row">
      <div class="item-main">
        <div><span class="pill pill-pub">${p.badge || '📰 Báo chí'}</span><small style="display:inline;">${p.source_name}</small></div>
        <strong>${p.title}</strong>
        <div class="btn-row" style="margin-top:8px;">
          <a href="${p.url}" target="_blank" rel="noopener" class="btn btn-ghost" style="min-height:32px;padding:4px 10px;font-size:12px;">🔗 Mở gốc</a>
          <button type="button" class="btn btn-danger" data-del-press="${p.id}" style="min-height:32px;padding:4px 10px;font-size:12px;">🗑️ Xóa</button>
        </div>
      </div>
    </div>
  `).join('') || '<p style="color:var(--muted);font-size:13px;">Chưa có tin báo chí nào trong Supabase.</p>';

  const galList = document.getElementById('admin-gallery-list');
  galList.innerHTML = state.gallery.map((g) => `
    <div class="item-row">
      <img class="item-thumb" src="${g.image_url}" alt="">
      <div class="item-main">
        <strong>${g.title}</strong>
        <small>${g.event_time || ''}</small>
        <div class="btn-row" style="margin-top:8px;">
          <button type="button" class="btn btn-danger" data-del-gal="${g.id}" style="min-height:32px;padding:4px 10px;font-size:12px;">🗑️ Xóa</button>
        </div>
      </div>
    </div>
  `).join('') || '<p style="color:var(--muted);font-size:13px;">Chưa có ảnh sự kiện nào trong Supabase.</p>';

  const leadList = document.getElementById('admin-leads-list');
  leadList.innerHTML = state.leads.map((l) => `
    <div class="item-row">
      <div class="item-main">
        <div>
          <span class="pill ${l.status === 'new' ? 'pill-new' : 'pill-pub'}">${l.status === 'new' ? 'Mới' : l.status === 'contacted' ? 'Đã liên hệ' : 'Đã chốt'}</span>
          <small style="display:inline;">${l.created_at ? new Date(l.created_at).toLocaleString('vi-VN') : ''}</small>
        </div>
        <strong>${l.full_name} — ${l.organization}</strong>
        <small>🎓 ${l.topic}</small>
        <small>📞 ${l.phone_zalo}${l.message ? ` · 📝 ${l.message}` : ''}</small>
        <div class="btn-row" style="margin-top:8px;">
          <a href="tel:${String(l.phone_zalo || '').replace(/\s+/g, '')}" class="btn btn-primary" style="min-height:34px;padding:4px 12px;font-size:12px;">📞 Gọi ngay</a>
          <button type="button" class="btn btn-ghost" data-lead-st="${l.id}:contacted" style="min-height:34px;padding:4px 10px;font-size:12px;">✓ Đã liên hệ</button>
          <button type="button" class="btn btn-ghost" data-lead-st="${l.id}:closed" style="min-height:34px;padding:4px 10px;font-size:12px;">🏆 Đã chốt</button>
        </div>
      </div>
    </div>
  `).join('') || '<p style="color:var(--muted);font-size:13px;">Chưa có yêu cầu đăng ký/hợp tác nào.</p>';

  bindDynamicButtons();
}

function bindDynamicButtons() {
  document.querySelectorAll('[data-edit-art]').forEach((b) => {
    b.onclick = () => {
      const a = state.articles.find((x) => String(x.id) === b.dataset.editArt);
      if (!a) return;
      document.getElementById('art-form-title').textContent = '✏️ Đang Chỉnh Sửa Bài Viết';
      document.getElementById('art-id').value = a.id;
      document.getElementById('art-title').value = a.title || '';
      document.getElementById('art-cat').value = a.category_slug || 'xu-huong';
      document.getElementById('art-status').value = a.status || 'published';
      document.getElementById('art-cover-url').value = a.cover_url || '';
      document.getElementById('art-cover-preview').src = a.cover_url || DEFAULT_COVER;
      document.getElementById('art-excerpt').value = a.excerpt || '';
      document.getElementById('art-md').value = a.content_md || '';
      document.getElementById('art-tags').value = Array.isArray(a.tags) ? a.tags.join(', ') : '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  });

  document.querySelectorAll('[data-toggle-art]').forEach((b) => {
    b.onclick = async () => {
      const [id, nextStatus] = b.dataset.toggleArt.split(':');
      if (demoMode) {
        state.articles = state.articles.map((x) => (String(x.id) === id ? { ...x, status: nextStatus } : x));
        renderAll();
        return toast(nextStatus === 'published' ? '✅ Đã duyệt đăng (Xem thử)' : '🙈 Đã ẩn bài (Xem thử)');
      }
      await apiAdmin('toggle_article_status', { id, status: nextStatus });
      toast(nextStatus === 'published' ? '✅ Đã duyệt xuất bản lên aiuni.edu.vn!' : '🙈 Đã ẩn bài khỏi trang công khai');
      loadDashboard();
    };
  });

  document.querySelectorAll('[data-del-art]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Xóa bài viết này khỏi website AIUNI?')) return;
      if (demoMode) { state.articles = state.articles.filter((x) => String(x.id) !== b.dataset.delArt); renderAll(); return toast('Đã xóa (Xem thử)'); }
      await apiAdmin('delete_article', { id: b.dataset.delArt });
      toast('🗑️ Đã xóa bài viết');
      loadDashboard();
    };
  });

  document.querySelectorAll('[data-del-press]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Xóa bài báo này?')) return;
      if (demoMode) { state.press = state.press.filter((x) => String(x.id) !== b.dataset.delPress); renderAll(); return toast('Đã xóa (Xem thử)'); }
      await apiAdmin('delete_press', { id: b.dataset.delPress });
      toast('🗑️ Đã xóa bài báo');
      loadDashboard();
    };
  });

  document.querySelectorAll('[data-del-gal]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Xóa ảnh sự kiện này?')) return;
      if (demoMode) { state.gallery = state.gallery.filter((x) => String(x.id) !== b.dataset.delGal); renderAll(); return toast('Đã xóa (Xem thử)'); }
      await apiAdmin('delete_gallery', { id: b.dataset.delGal });
      toast('🗑️ Đã xóa ảnh sự kiện');
      loadDashboard();
    };
  });

  document.querySelectorAll('[data-lead-st]').forEach((b) => {
    b.onclick = async () => {
      const [id, st] = b.dataset.leadSt.split(':');
      if (demoMode) return toast('Chế độ xem thử không lưu DB');
      await apiAdmin('update_lead_status', { id, status: st });
      toast('✅ Đã cập nhật trạng thái khách hàng');
      loadDashboard();
    };
  });
}

document.addEventListener('DOMContentLoaded', () => {
  if (adminToken) enterApp(false);

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = document.getElementById('admin-pass').value;
    try {
      const res = await apiAdmin('login', { password: pwd });
      adminToken = res.token;
      localStorage.setItem(TOKEN_KEY, adminToken);
      toast('✅ Đăng nhập AIUNI CMS thành công!');
      enterApp(false);
    } catch (err) {
      toast(`❌ ${err.message}`, 3500);
    }
  });

  document.getElementById('btn-preview-mode').addEventListener('click', () => enterApp(true));
  document.getElementById('btn-logout').addEventListener('click', logout);
  document.getElementById('btn-refresh-all').addEventListener('click', loadDashboard);

  document.querySelectorAll('.btab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btab').forEach((x) => x.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((x) => x.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`pane-${btn.dataset.pane}`).classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  async function handleImagePick(fileInput, urlInput, previewImg, folder) {
    const file = fileInput.files?.[0];
    if (!file) return;
    toast('⏳ Đang nén ảnh tối ưu WebP...');
    try {
      const dataUrl = await compressPhoneImage(file);
      previewImg.src = dataUrl;
      if (demoMode) {
        urlInput.value = dataUrl.slice(0, 48) + '... (Local Preview)';
        return toast('✅ Đã nén ảnh xong (Xem thử Local)');
      }
      toast('☁️ Đang tải ảnh lên Supabase CDN...');
      const uploaded = await apiAdmin('upload_image', { dataUrl, folder, altText: file.name });
      urlInput.value = uploaded.publicUrl;
      previewImg.src = uploaded.publicUrl;
      toast(`✅ Đã tải ảnh (${uploaded.sizeKb} KB) lên CDN!`);
    } catch (err) {
      toast(`❌ ${err.message}`, 3500);
    }
  }

  document.getElementById('btn-art-pick').addEventListener('click', () => document.getElementById('art-file').click());
  document.getElementById('art-file').addEventListener('change', (e) =>
    handleImagePick(e.target, document.getElementById('art-cover-url'), document.getElementById('art-cover-preview'), 'posts')
  );
  document.getElementById('btn-gal-pick').addEventListener('click', () => document.getElementById('gal-file').click());
  document.getElementById('gal-file').addEventListener('change', (e) =>
    handleImagePick(e.target, document.getElementById('gal-url'), document.getElementById('gal-preview'), 'gallery')
  );

  document.getElementById('btn-ai-article').addEventListener('click', async () => {
    const rawText = document.getElementById('ai-notes').value.trim();
    if (!rawText) return toast('Vui lòng gõ 2-3 ý chính trước khi bấm AI biên tập.');
    if (demoMode) return toast('✨ Nút AI hoạt động khi deploy lên Netlify có GEMINI_API_KEY.');
    toast('✨ Gemini AI đang biên tập bài viết...');
    try {
      const { result } = await apiAdmin('ai_format', { mode: 'article', rawText });
      document.getElementById('art-title').value = result.title || '';
      document.getElementById('art-cat').value = result.category_slug || 'xu-huong';
      document.getElementById('art-excerpt').value = result.excerpt || '';
      document.getElementById('art-md').value = result.content_md || '';
      document.getElementById('art-tags').value = (result.tags || []).join(', ');
      toast('✅ AI đã biên tập xong! Kiểm tra nhanh rồi bấm Đăng.');
    } catch (err) {
      toast(`❌ ${err.message}`, 3500);
    }
  });

  document.getElementById('btn-ai-press').addEventListener('click', async () => {
    const url = document.getElementById('press-url').value.trim();
    if (!url) return toast('Vui lòng dán đường link bài báo trước.');
    if (demoMode) return toast('✨ Nút AI đọc link hoạt động khi deploy lên Netlify.');
    toast('🔍 AI đang đọc link báo...');
    try {
      const { result } = await apiAdmin('ai_format', { mode: 'press', url });
      document.getElementById('press-type').value = result.type || 'press';
      document.getElementById('press-cat-slug').value = result.category_slug || 'ai-first';
      document.getElementById('press-source').value = result.source_name || '';
      document.getElementById('press-badge').value = result.badge || '📰 Báo chí';
      document.getElementById('press-title').value = result.title || '';
      document.getElementById('press-summary').value = result.summary || '';
      toast('✅ Đã trích xuất xong! Bấm Thêm vào mục Báo chí.');
    } catch (err) {
      toast(`❌ ${err.message}`, 3500);
    }
  });

  document.getElementById('btn-art-reset').addEventListener('click', () => {
    document.getElementById('article-form').reset();
    document.getElementById('art-id').value = '';
    document.getElementById('art-form-title').textContent = '📝 Đăng Bài Viết Mới AIUNI (30 giây)';
  });

  document.getElementById('article-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      id: document.getElementById('art-id').value || undefined,
      title: document.getElementById('art-title').value,
      category_slug: document.getElementById('art-cat').value,
      status: document.getElementById('art-status').value,
      cover_url: document.getElementById('art-cover-url').value || DEFAULT_COVER,
      excerpt: document.getElementById('art-excerpt').value,
      content_md: document.getElementById('art-md').value,
      tags: document.getElementById('art-tags').value
    };
    if (demoMode) {
      state.articles.unshift({ id: `demo-${Date.now()}`, ...payload, date_display: 'Hôm nay' });
      renderAll();
      e.target.reset();
      return toast('✅ Đã thêm vào danh sách Xem thử!');
    }
    try {
      await apiAdmin('save_article', payload);
      toast('🚀 Đã đăng bài viết lên aiuni.edu.vn!');
      e.target.reset();
      document.getElementById('art-id').value = '';
      loadDashboard();
    } catch (err) {
      toast(`❌ ${err.message}`, 3500);
    }
  });

  document.getElementById('btn-press-reset').addEventListener('click', () => {
    document.getElementById('press-form').reset();
    document.getElementById('press-id').value = '';
  });

  document.getElementById('press-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      id: document.getElementById('press-id').value || undefined,
      url: document.getElementById('press-url').value,
      type: document.getElementById('press-type').value,
      category_slug: document.getElementById('press-cat-slug').value,
      source_name: document.getElementById('press-source').value,
      badge: document.getElementById('press-badge').value || '📰 Báo chí',
      title: document.getElementById('press-title').value,
      summary: document.getElementById('press-summary').value
    };
    if (demoMode) {
      state.press.unshift({ id: `demo-p-${Date.now()}`, ...payload });
      renderAll();
      e.target.reset();
      return toast('✅ Đã thêm bài báo (Xem thử)');
    }
    try {
      await apiAdmin('save_press', payload);
      toast('🚀 Đã thêm bài báo lên aiuni.edu.vn!');
      e.target.reset();
      loadDashboard();
    } catch (err) {
      toast(`❌ ${err.message}`, 3500);
    }
  });

  document.getElementById('gallery-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      id: document.getElementById('gal-id').value || undefined,
      image_url: document.getElementById('gal-url').value,
      title: document.getElementById('gal-title').value,
      subtitle: document.getElementById('gal-sub').value,
      event_time: document.getElementById('gal-time').value,
      back_desc: document.getElementById('gal-desc').value,
      bullets: document.getElementById('gal-bullets').value
    };
    if (demoMode) {
      state.gallery.unshift({ id: `demo-g-${Date.now()}`, ...payload });
      renderAll();
      e.target.reset();
      return toast('✅ Đã thêm ảnh sự kiện (Xem thử)');
    }
    try {
      await apiAdmin('save_gallery', payload);
      toast('📸 Đã thêm ảnh sự kiện AIUNI!');
      e.target.reset();
      loadDashboard();
    } catch (err) {
      toast(`❌ ${err.message}`, 3500);
    }
  });
});
