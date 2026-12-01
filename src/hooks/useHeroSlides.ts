import { useState, useEffect, useCallback } from 'react';
import { HeroSlide } from '../types/product';
import { bannerService } from '../services/bannerService';

export function useHeroSlides(onlyActive: boolean = true) {
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSlides = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = onlyActive
        ? await bannerService.getActiveSlides()
        : await bannerService.getAllSlidesAdmin();
      setSlides(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load slides');
    } finally {
      setLoading(false);
    }
  }, [onlyActive]);

  useEffect(() => {
    fetchSlides();
  }, [fetchSlides]);

  const toggleActive = async (id: string, isActive: boolean) => {
    await bannerService.toggleSlideActive(id, isActive);
    setSlides((prev) =>
      prev.map((s) => (s.id === id ? { ...s, is_active: isActive } : s))
    );
  };

  const removeSlide = async (id: string) => {
    await bannerService.deleteSlide(id);
    setSlides((prev) => prev.filter((s) => s.id !== id));
  };

  return {
    slides,
    loading,
    error,
    refetch: fetchSlides,
    toggleActive,
    removeSlide,
  };
}
