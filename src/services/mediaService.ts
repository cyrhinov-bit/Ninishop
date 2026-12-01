import { supabase } from './supabaseClient';

export type MediaFolder = 'products' | 'categories' | 'banners';

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  folder: MediaFolder;
  sizeFormatted: string;
  created_at: string;
}

const BUCKETS: MediaFolder[] = ['banners', 'products', 'categories'];

const formatBytes = (bytes?: number): string => {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const sanitizeFileName = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || `image-${Date.now()}.jpg`;

export const mediaService = {
  /**
   * Lists files stored in the public Supabase Storage buckets.
   */
  async listMedia(): Promise<MediaAsset[]> {
    const results: MediaAsset[] = [];

    for (const bucket of BUCKETS) {
      const { data, error } = await supabase.storage.from(bucket).list('', {
        limit: 200,
        sortBy: { column: 'created_at', order: 'desc' },
      });

      if (error) {
        console.error(`Unable to list bucket ${bucket}`, error.message);
        continue;
      }

      for (const item of data ?? []) {
        if (!item.id || !item.name || item.name.startsWith('.')) continue;

        const { data: publicUrl } = supabase.storage.from(bucket).getPublicUrl(item.name);

        results.push({
          id: `${bucket}/${item.name}`,
          name: item.name,
          url: publicUrl.publicUrl,
          folder: bucket,
          sizeFormatted: formatBytes(
            typeof item.metadata?.size === 'number' ? item.metadata.size : undefined
          ),
          created_at: item.created_at || new Date().toISOString(),
        });
      }
    }

    return results.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  /**
   * Uploads a real image file to the selected public bucket.
   */
  async uploadFile(file: File, folder: MediaFolder): Promise<MediaAsset> {
    if (!file.type.startsWith('image/')) {
      throw new Error('Only image files can be uploaded.');
    }

    if (file.size > 8 * 1024 * 1024) {
      throw new Error('Images must be smaller than 8 MB.');
    }

    const path = `${Date.now()}-${sanitizeFileName(file.name)}`;

    const { error } = await supabase.storage.from(folder).upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

    if (error) throw new Error(error.message);

    const { data: publicUrl } = supabase.storage.from(folder).getPublicUrl(path);

    return {
      id: `${folder}/${path}`,
      name: file.name,
      url: publicUrl.publicUrl,
      folder,
      sizeFormatted: formatBytes(file.size),
      created_at: new Date().toISOString(),
    };
  },

  /**
   * Deletes a file from Supabase Storage.
   */
  async deleteMedia(id: string): Promise<boolean> {
    const [bucket, ...rest] = id.split('/');
    const path = rest.join('/');

    if (!BUCKETS.includes(bucket as MediaFolder) || !path) {
      throw new Error('Invalid media reference.');
    }

    const { error } = await supabase.storage
      .from(bucket as MediaFolder)
      .remove([path]);

    if (error) throw new Error(error.message);
    return true;
  },
};
