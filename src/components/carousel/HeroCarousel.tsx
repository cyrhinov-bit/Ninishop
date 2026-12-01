import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HeroSlide } from '../../types/product';

interface HeroCarouselProps {
  slides: HeroSlide[];
  autoplayInterval?: number;
}

export const HeroCarousel: React.FC<HeroCarouselProps> = ({
  slides,
  autoplayInterval = 5000,
}) => {
  const { i18n } = useTranslation();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<number | null>(null);

  const isFrench = i18n.language.startsWith('fr');

  const activeSlides = slides.filter((slide) => slide.is_active);

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
  };

  // Autoplay handler
  useEffect(() => {
    if (activeSlides.length <= 1 || isPaused || autoplayInterval <= 0) return;

    timerRef.current = window.setInterval(() => {
      nextSlide();
    }, autoplayInterval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [currentIndex, isPaused, activeSlides.length, autoplayInterval]);

  // Featured products can be added/removed while the carousel is mounted.
  // Keep the index valid so a shorter slide list never renders undefined.
  useEffect(() => {
    if (currentIndex >= activeSlides.length) {
      setCurrentIndex(0);
    }
  }, [currentIndex, activeSlides.length]);

  if (activeSlides.length === 0) {
    return null; // Do not render an empty banner area as required
  }

  const safeIndex = Math.min(currentIndex, activeSlides.length - 1);
  const currentSlide = activeSlides[safeIndex];
  const isProductSlide = currentSlide.source === 'product';
  const title = isFrench ? (currentSlide.title_fr || currentSlide.title_en) : currentSlide.title_en;
  const subtitle = isFrench ? (currentSlide.subtitle_fr || currentSlide.subtitle_en) : currentSlide.subtitle_en;
  const buttonText = isFrench ? (currentSlide.button_text_fr || currentSlide.button_text_en) : currentSlide.button_text_en;

  return (
    <div
      className="relative overflow-hidden bg-slate-900 text-white rounded-2xl mx-4 sm:mx-6 lg:mx-8 my-4 shadow-xl h-[420px] sm:h-[480px] lg:h-[520px]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      {/* Background Image with Gradient Overlay */}
      <div className="absolute inset-0 z-0">
        <picture className="block w-full h-full">
          {currentSlide.mobile_image_url && (
            <source media="(max-width: 640px)" srcSet={currentSlide.mobile_image_url} />
          )}
          <img
            src={currentSlide.image_url}
            alt={title || 'A Côté Banner'}
            className={`absolute inset-0 w-full h-full transition-all duration-700 ease-out ${
              isProductSlide
                ? 'object-contain object-center sm:object-right p-4 sm:p-8'
                : 'object-cover object-center'
            }`}
          />
        </picture>
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-slate-950/20 sm:from-slate-950/85 sm:via-slate-950/50 sm:to-transparent"></div>
      </div>

      {/* Slide Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-12 py-16 sm:py-20 flex flex-col justify-center h-full">
        <div className="max-w-xl space-y-4">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-orange-500/20 text-orange-400 text-xs font-bold uppercase tracking-wider backdrop-blur-sm border border-orange-500/30">
            <span>{isFrench ? 'En vedette' : 'Featured'}</span>
          </div>

          {title && (
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white leading-tight line-clamp-2">
              {title}
            </h2>
          )}

          {subtitle && (
            <p className="text-sm sm:text-base text-slate-200 line-clamp-3 max-w-lg leading-relaxed">
              {subtitle}
            </p>
          )}

          {buttonText && currentSlide.button_url && (
            <div className="pt-2">
              <a
                href={currentSlide.button_url}
                className="inline-flex items-center justify-center px-6 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm shadow-lg hover:shadow-orange-600/30 transition-all transform hover:-translate-y-0.5"
              >
                {buttonText}
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Manual Navigation Arrows */}
      {activeSlides.length > 1 && (
        <>
          <button
            onClick={prevSlide}
            aria-label="Previous Slide"
            className="absolute left-3 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-sm transition opacity-80 hover:opacity-100"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={nextSlide}
            aria-label="Next Slide"
            className="absolute right-3 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/40 hover:bg-black/70 text-white backdrop-blur-sm transition opacity-80 hover:opacity-100"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Dots Indicators */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center space-x-2">
            {activeSlides.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`transition-all rounded-full ${idx === safeIndex
                    ? 'w-8 h-2 bg-orange-500'
                    : 'w-2 h-2 bg-white/50 hover:bg-white/80'
                  }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};
