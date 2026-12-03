-- ============================================================================
-- AIUNI.EDU.VN — HỆ THỐNG CMS SUPABASE + BOT TELEGRAM (THEO CHUẨN WEBNASA)
-- SUPABASE POSTGRESQL + STORAGE SCHEMA (6 BẢNG CHÍNH + 1 BẢNG NHÁP TELEGRAM)
-- Chạy 1 lần duy nhất trong Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. BẢNG BÀI VIẾT TIN TỨC & CHUYÊN MÔN AIUNI
CREATE TABLE IF NOT EXISTS public.articles (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          TEXT UNIQUE NOT NULL,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL DEFAULT 'Xu hướng Công nghệ',
  category_slug TEXT NOT NULL DEFAULT 'xu-huong',
  date_display  TEXT,
  excerpt       TEXT DEFAULT '',
  content_md    TEXT NOT NULL DEFAULT '',
  content_html  TEXT NOT NULL DEFAULT '',
  cover_url     TEXT DEFAULT 'https://images.unsplash.com/photo-1677442136019-21780efad99a?q=80&w=1200&auto=format&fit=crop',
  tags          TEXT[] DEFAULT '{}',
  author        TEXT DEFAULT 'Ban Học thuật AIUNI',
  author_role   TEXT DEFAULT 'Học viện Công nghệ AIUNI',
  read_time     TEXT DEFAULT '5 phút đọc',
  status        TEXT DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  is_featured   BOOLEAN DEFAULT FALSE,
  published_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_articles_pub ON public.articles (status, published_at DESC);

-- 2. BẢNG BÁO CHÍ - TRUYỀN HÌNH & CỔNG TTĐT ĐƯA TIN VỀ AIUNI
CREATE TABLE IF NOT EXISTS public.press_items (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ext_id        TEXT UNIQUE,
  type          TEXT NOT NULL DEFAULT 'press' CHECK (type IN ('gov', 'press')),
  source_name   TEXT NOT NULL,
  title         TEXT NOT NULL,
  category      TEXT NOT NULL DEFAULT 'Truyền thông AIUNI',
  category_slug TEXT NOT NULL DEFAULT 'ai-first',
  url           TEXT NOT NULL,
  badge         TEXT DEFAULT '📰 Báo chí',
  summary       TEXT DEFAULT '',
  sort_order    INT DEFAULT 0,
  status        TEXT DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  published_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_press_pub ON public.press_items (status, sort_order ASC, published_at DESC);

-- 3. BẢNG HOẠT ĐỘNG & ẢNH SỰ KIỆN AIUNI
CREATE TABLE IF NOT EXISTS public.gallery_events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ext_key       TEXT UNIQUE,
  title         TEXT NOT NULL,
  subtitle      TEXT DEFAULT '',
  kicker        TEXT DEFAULT 'HOẠT ĐỘNG AIUNI',
  back_title    TEXT DEFAULT '',
  back_desc     TEXT DEFAULT '',
  bullets       TEXT[] DEFAULT '{}',
  event_time    TEXT DEFAULT '',
  image_url     TEXT NOT NULL,
  sort_order    INT DEFAULT 0,
  status        TEXT DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gallery_pub ON public.gallery_events (status, sort_order ASC, created_at DESC);

-- 4. BẢNG CHƯƠNG TRÌNH ĐÀO TẠO
CREATE TABLE IF NOT EXISTS public.training_programs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code            TEXT UNIQUE NOT NULL,
  short_code      TEXT NOT NULL,
  title           TEXT NOT NULL,
  duration        TEXT DEFAULT '',
  target_audience TEXT DEFAULT '',
  topic_value     TEXT DEFAULT '',
  modules         JSONB NOT NULL DEFAULT '[]'::jsonb,
  outcome         TEXT DEFAULT '',
  is_active       BOOLEAN DEFAULT TRUE,
  sort_order      INT DEFAULT 0,
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- 5. BẢNG KHÁCH HÀNG / ĐĂNG KÝ HỌC & HỢP TÁC ĐÀO TẠO
CREATE TABLE IF NOT EXISTS public.contact_leads (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name     TEXT NOT NULL,
  organization  TEXT NOT NULL,
  phone_zalo    TEXT NOT NULL,
  topic         TEXT NOT NULL,
  message       TEXT DEFAULT '',
  status        TEXT DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  source_page   TEXT DEFAULT 'aiuni.edu.vn',
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_created ON public.contact_leads (created_at DESC);

-- 6. BẢNG QUẢN LÝ TÀI NGUYÊN ẢNH ĐÃ TỐI ƯU
CREATE TABLE IF NOT EXISTS public.media_assets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_path   TEXT NOT NULL,
  public_url    TEXT NOT NULL,
  alt_text      TEXT DEFAULT '',
  size_kb       INT DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- 7. BẢNG LƯU BẢN NHÁP TẠM CHỜ DUYỆT 1 CHẠM TỪ BOT TELEGRAM
CREATE TABLE IF NOT EXISTS public.telegram_drafts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id       TEXT NOT NULL,
  draft_type    TEXT NOT NULL CHECK (draft_type IN ('article', 'press', 'gallery')),
  payload       JSONB NOT NULL,
  status        TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'discarded')),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — BẢO MẬT CHUẨN PRODUCTION
-- ============================================================================
ALTER TABLE public.articles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.press_items       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_events    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_leads     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telegram_drafts   ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_articles" ON public.articles;
CREATE POLICY "public_read_articles" ON public.articles
  FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "public_read_press" ON public.press_items;
CREATE POLICY "public_read_press" ON public.press_items
  FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "public_read_gallery" ON public.gallery_events;
CREATE POLICY "public_read_gallery" ON public.gallery_events
  FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS "public_read_programs" ON public.training_programs;
CREATE POLICY "public_read_programs" ON public.training_programs
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "public_read_media" ON public.media_assets;
CREATE POLICY "public_read_media" ON public.media_assets
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "public_insert_leads" ON public.contact_leads;
CREATE POLICY "public_insert_leads" ON public.contact_leads
  FOR INSERT WITH CHECK (TRUE);

-- ============================================================================
-- STORAGE BUCKET CHO ẢNH AIUNI (CÔNG KHAI ĐỌC, CHỈ SERVER/ADMIN GHI)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('aiuni-media', 'aiuni-media', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

DROP POLICY IF EXISTS "public_read_aiuni_media" ON storage.objects;
CREATE POLICY "public_read_aiuni_media" ON storage.objects
  FOR SELECT USING (bucket_id = 'aiuni-media');

-- ============================================================================
-- PHÂN QUYỀN ROLE (BẮT BUỘC TRÊN POSTGRES 15+/17 SUPABASE MỚI)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.articles, public.press_items, public.gallery_events, public.training_programs, public.media_assets TO anon, authenticated;
GRANT INSERT ON public.contact_leads TO anon, authenticated;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
