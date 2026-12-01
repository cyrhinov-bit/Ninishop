import { supabase } from './supabaseClient';
import { Category } from '../types/product';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const categoryRow = (category: Partial<Category>) => ({
  slug: category.slug || `category-${Date.now()}`,
  name_en: category.name_en || 'New Category',
  name_fr: category.name_fr || 'Nouvelle Catégorie',
  description_en: category.description_en || null,
  description_fr: category.description_fr || null,
  image_url: category.image_url || null,
  display_order: category.display_order ?? 0,
  is_active: category.is_active ?? true,
});

export const categoryService = {
  /**
   * Public: active categories for storefront navigation.
   */
  async getActiveCategories(): Promise<Category[]> {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    if (error) {
      console.error('Unable to load categories', error.message);
      return [];
    }

    return (data ?? []) as Category[];
  },

  /**
   * Admin: all categories including inactive ones.
   */
  async getAllCategoriesAdmin(): Promise<Category[]> {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('display_order', { ascending: true });

    if (error) {
      console.error('Unable to load admin categories', error.message);
      return [];
    }

    return (data ?? []) as Category[];
  },

  /**
   * Admin: creates or updates a category.
   */
  async saveCategory(category: Partial<Category>): Promise<Category> {
    const row = categoryRow(category);

    if (category.id && UUID_RE.test(category.id)) {
      const { data, error } = await supabase
        .from('categories')
        .update(row)
        .eq('id', category.id)
        .select('*')
        .single();

      if (error) throw new Error(error.message);
      return data as Category;
    }

    const { data, error } = await supabase
      .from('categories')
      .insert(row)
      .select('*')
      .single();

    if (error) throw new Error(error.message);
    return data as Category;
  },

  /**
   * Admin: deletes a category.
   */
  async deleteCategory(id: string): Promise<boolean> {
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return true;
  },
};
