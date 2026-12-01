import { supabase } from './supabaseClient';
import { HeroSlide } from '../types/product';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isScheduled = (slide: HeroSlide, now = Date.now()): boolean => {
  if (!slide.is_active) return false;
  if (slide.start_at && new Date(slide.start_at).getTime() > now) return false;
  if (slide.end_at && new Date(slide.end_at).getTime() < now) return false;
  return true;
};

const slideRow = (slide: Partial<HeroSlide>) => ({
  title_en: slide.title_en || null,
  title_fr: slide.title_fr || null,
  subtitle_en: slide.subtitle_en || null,
  subtitle_fr: slide.subtitle_fr || null,
  image_url: slide.image_url || '',
  mobile_image_url: slide.mobile_image_url || null,
  button_text_en: slide.button_text_en || null,
  button_text_fr: slide.button_text_fr || null,
  button_url: slide.button_url || null,
  link_type: slide.link_type || 'internal',
  display_order: slide.display_order ?? 0,
  start_at: slide.start_at || null,
  end_at: slide.end_at || null,
  is_active: slide.is_active ?? true,
});

export const bannerService = {
  /**
   * Public: active hero slides within their publication window.
   */
  async getActiveSlides(): Promise<HeroSlide[]> {
    const { data, error } = await supabase
      .from('hero_slides')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    if (error) {
      console.error('Unable to load hero slides', error.message);
      return [];
    }

    return ((data ?? []) as HeroSlide[]).filter((s) => isScheduled(s));
  },

  /**
   * Admin: all hero slides, including scheduled and inactive ones.
   */
  async getAllSlidesAdmin(): Promise<HeroSlide[]> {
    const { data, error } = await supabase
      .from('hero_slides')
      .select('*')
      .order('display_order', { ascending: true });

    if (error) {
      console.error('Unable to load admin slides', error.message);
      return [];
    }

    return (data ?? []) as HeroSlide[];
  },

  /**
   * Admin: creates or updates a hero slide.
   */
  async saveSlide(slide: Partial<HeroSlide>): Promise<HeroSlide> {
    const row = slideRow(slide);

    if (slide.id && UUID_RE.test(slide.id)) {
      const { data, error } = await supabase
        .from('hero_slides')
        .update(row)
        .eq('id', slide.id)
        .select('*')
        .single();

      if (error) throw new Error(error.message);
      return data as HeroSlide;
    }

    const { data, error } = await supabase
      .from('hero_slides')
      .insert(row)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return data as HeroSlide;
  },

  /**
   * Admin: toggles a slide's active flag.
   */
  async toggleSlideActive(id: string, isActive: boolean): Promise<boolean> {
    const { error } = await supabase
      .from('hero_slides')
      .update({ is_active: isActive })
      .eq('id', id);

    if (error) throw new Error(error.message);
    return true;
  },

  /**
   * Admin: deletes a hero slide.
   */
  async deleteSlide(id: string): Promise<boolean> {
    const { error } = await supabase.from('hero_slides').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  },
};
