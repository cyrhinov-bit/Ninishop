ALTER TABLE public.store_settings
  ADD COLUMN announcement_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN announcement_message_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN announcement_message_fr TEXT NOT NULL DEFAULT '',
  ADD COLUMN announcement_cta_label_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN announcement_cta_label_fr TEXT NOT NULL DEFAULT '',
  ADD COLUMN announcement_cta_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN announcement_start_at TIMESTAMPTZ,
  ADD COLUMN announcement_end_at TIMESTAMPTZ,
  ADD CONSTRAINT store_settings_announcement_schedule_check
    CHECK (
      announcement_start_at IS NULL
      OR announcement_end_at IS NULL
      OR announcement_end_at > announcement_start_at
    );

NOTIFY pgrst, 'reload schema';
