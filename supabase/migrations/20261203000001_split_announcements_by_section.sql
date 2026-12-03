CREATE TABLE public.store_announcements (
  section TEXT PRIMARY KEY CHECK (section IN ('dish', 'food_product')),
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  message_en TEXT NOT NULL DEFAULT '',
  message_fr TEXT NOT NULL DEFAULT '',
  cta_label_en TEXT NOT NULL DEFAULT '',
  cta_label_fr TEXT NOT NULL DEFAULT '',
  cta_url TEXT NOT NULL DEFAULT '',
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT store_announcements_schedule_check
    CHECK (start_at IS NULL OR end_at IS NULL OR end_at > start_at)
);

INSERT INTO public.store_announcements (
  section,
  is_enabled,
  message_en,
  message_fr,
  cta_label_en,
  cta_label_fr,
  cta_url,
  start_at,
  end_at
)
SELECT
  sections.section,
  settings.announcement_enabled,
  settings.announcement_message_en,
  settings.announcement_message_fr,
  settings.announcement_cta_label_en,
  settings.announcement_cta_label_fr,
  settings.announcement_cta_url,
  settings.announcement_start_at,
  settings.announcement_end_at
FROM (
  SELECT *
  FROM public.store_settings
  ORDER BY created_at ASC
  LIMIT 1
) AS settings
CROSS JOIN (VALUES ('dish'), ('food_product')) AS sections(section)
ON CONFLICT (section) DO NOTHING;

ALTER TABLE public.store_settings
  DROP COLUMN announcement_enabled,
  DROP COLUMN announcement_message_en,
  DROP COLUMN announcement_message_fr,
  DROP COLUMN announcement_cta_label_en,
  DROP COLUMN announcement_cta_label_fr,
  DROP COLUMN announcement_cta_url,
  DROP COLUMN announcement_start_at,
  DROP COLUMN announcement_end_at;

ALTER TABLE public.store_announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read store announcements"
  ON public.store_announcements FOR SELECT USING (TRUE);

CREATE POLICY "Admin full access store announcements"
  ON public.store_announcements FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.store_announcements
  TO anon, authenticated, service_role;
