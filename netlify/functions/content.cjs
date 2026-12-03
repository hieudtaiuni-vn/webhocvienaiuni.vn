/**
 * NETLIFY FUNCTION: GET /api/content
 * Hợp nhất dữ liệu công khai (Articles, Press, Gallery Events, Curricula) từ Supabase cho aiuni.edu.vn
 * Có Cache 60s + Fallback tĩnh phía Frontend nếu chưa cấu hình Supabase.
 */

const { DEFAULT_COVER, jsonResponse, isSupabaseConfigured, sbRest } = require('./_lib/supabase.cjs');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return jsonResponse(200, '');
  if (event.httpMethod !== 'GET') return jsonResponse(405, { error: 'Method Not Allowed' });

  const cacheHeaders = { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' };

  if (!isSupabaseConfigured()) {
    return jsonResponse(200, { configured: false, source: 'static-fallback' }, cacheHeaders);
  }

  try {
    const [articlesRaw, pressRaw, galleryRaw, programsRaw] = await Promise.all([
      sbRest('articles?status=eq.published&order=published_at.desc&limit=60', { useService: false }),
      sbRest('press_items?status=eq.published&order=sort_order.asc,published_at.desc&limit=200', { useService: false }),
      sbRest('gallery_events?status=eq.published&order=sort_order.asc,created_at.desc&limit=60', { useService: false }),
      sbRest('training_programs?is_active=eq.true&order=sort_order.asc', { useService: false })
    ]);

    const articles = (articlesRaw || []).map((a) => ({
      id: a.slug || a.id,
      dbId: a.id,
      slug: a.slug,
      title: a.title,
      category: a.category || 'Xu hướng Công nghệ',
      categorySlug: a.category_slug || 'xu-huong',
      date: a.date_display || new Date(a.published_at).toLocaleDateString('vi-VN'),
      author: a.author || 'Ban Học thuật AIUNI',
      authorRole: a.author_role || 'Học viện Công nghệ AIUNI',
      readTime: a.read_time || '5 phút đọc',
      coverImage: a.cover_url || DEFAULT_COVER,
      excerpt: a.excerpt || '',
      tags: Array.isArray(a.tags) ? a.tags : [],
      source: 'supabase',
      content: a.content_md || a.excerpt || '',
      contentHtml: a.content_html || '',
      createdAt: a.published_at || a.updated_at
    }));

    const press = (pressRaw || []).map((p) => ({
      id: p.ext_id || p.id,
      dbId: p.id,
      type: p.type,
      publisher: p.source_name,
      sourceName: p.source_name,
      title: p.title,
      category: p.category,
      categorySlug: p.category_slug,
      url: p.url,
      badge: p.badge,
      description: p.summary || '',
      summary: p.summary || ''
    }));

    const gallery = (galleryRaw || []).map((g) => ({
      id: g.id,
      img: g.image_url,
      title: g.title,
      subtitle: g.subtitle || '',
      kicker: g.kicker || 'HOẠT ĐỘNG AIUNI',
      backTitle: g.back_title || g.title,
      backDesc: g.back_desc || '',
      bullets: Array.isArray(g.bullets) ? g.bullets : [],
      time: g.event_time || ''
    }));

    const curricula = (programsRaw || []).map((c) => ({
      id: c.short_code?.toLowerCase() || c.id,
      code: c.code,
      shortCode: c.short_code,
      duration: c.duration,
      title: c.title,
      target: c.target_audience,
      topicValue: c.topic_value || c.title,
      modules: Array.isArray(c.modules) ? c.modules : [],
      outcome: c.outcome
    }));

    return jsonResponse(
      200,
      {
        configured: true,
        source: 'supabase',
        updatedAt: new Date().toISOString(),
        articles,
        press,
        gallery,
        curricula
      },
      cacheHeaders
    );
  } catch (err) {
    console.error('GET /api/content error:', err.message);
    return jsonResponse(200, { configured: false, source: 'fallback-on-error', error: err.message }, cacheHeaders);
  }
};
