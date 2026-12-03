import { supabase } from './supabaseClient';

export type AnnouncementSection = 'dish' | 'food_product';

export interface StoreAnnouncement {
  section: AnnouncementSection;
  isEnabled: boolean;
  messageEn: string;
  messageFr: string;
  ctaLabelEn: string;
  ctaLabelFr: string;
  ctaUrl: string;
  startAt: string | null;
  endAt: string | null;
}

const DEFAULT_ANNOUNCEMENTS: StoreAnnouncement[] = [
  {
    section: 'dish',
    isEnabled: false,
    messageEn: '',
    messageFr: '',
    ctaLabelEn: '',
    ctaLabelFr: '',
    ctaUrl: '',
    startAt: null,
    endAt: null,
  },
  {
    section: 'food_product',
    isEnabled: false,
    messageEn: '',
    messageFr: '',
    ctaLabelEn: '',
    ctaLabelFr: '',
    ctaUrl: '',
    startAt: null,
    endAt: null,
  },
];

const fromRow = (row: {
  section: AnnouncementSection;
  is_enabled: boolean | null;
  message_en: string | null;
  message_fr: string | null;
  cta_label_en: string | null;
  cta_label_fr: string | null;
  cta_url: string | null;
  start_at: string | null;
  end_at: string | null;
}): StoreAnnouncement => ({
  section: row.section,
  isEnabled: row.is_enabled ?? false,
  messageEn: row.message_en ?? '',
  messageFr: row.message_fr ?? '',
  ctaLabelEn: row.cta_label_en ?? '',
  ctaLabelFr: row.cta_label_fr ?? '',
  ctaUrl: row.cta_url ?? '',
  startAt: row.start_at,
  endAt: row.end_at,
});

export const DEFAULT_STORE_ANNOUNCEMENTS = DEFAULT_ANNOUNCEMENTS;

export const storeAnnouncementService = {
  async getAnnouncements(): Promise<StoreAnnouncement[]> {
    const { data, error } = await supabase
      .from('store_announcements')
      .select('*')
      .order('section', { ascending: true });

    if (error) throw new Error(error.message);

    const announcementsBySection = new Map(
      (data ?? []).map((row) => [row.section, fromRow(row)])
    );

    return DEFAULT_ANNOUNCEMENTS.map(
      (announcement) => announcementsBySection.get(announcement.section) ?? announcement
    );
  },

  async saveAnnouncements(announcements: StoreAnnouncement[]): Promise<void> {
    const rows = announcements.map((announcement) => ({
      section: announcement.section,
      is_enabled: announcement.isEnabled,
      message_en: announcement.messageEn ?? '',
      message_fr: announcement.messageFr ?? '',
      cta_label_en: announcement.ctaLabelEn ?? '',
      cta_label_fr: announcement.ctaLabelFr ?? '',
      cta_url: (announcement.ctaUrl ?? '').trim(),
      start_at: announcement.startAt,
      end_at: announcement.endAt,
    }));

    const { error } = await supabase
      .from('store_announcements')
      .upsert(rows, { onConflict: 'section' });

    if (error) throw new Error(error.message);
  },
};
