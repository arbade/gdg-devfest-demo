'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import Image from 'next/image';
import { useCallback, useEffect, useState, useRef, TouchEvent } from 'react';

import { Button } from '@/components/ui/button';
import { useSwipe } from '@/hooks/useSwipe';
import { BLUR_PLACEHOLDER } from '@/lib/constants/images';
import { cn } from '@/lib/utils';

interface PhotoLightboxProps {
  photos: string[];
  restaurantName: string;
  isOpen: boolean;
  onClose: () => void;
  initialIndex?: number;
}

export function PhotoLightbox({
  photos,
  restaurantName,
  isOpen,
  onClose,
  initialIndex = 0,
}: PhotoLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [isImageLoading, setIsImageLoading] = useState(true);
  const triggerRef = useRef<HTMLElement | null>(null);

  // Store the trigger element when opening
  useEffect(() => {
    if (isOpen) {
      triggerRef.current = document.activeElement as HTMLElement;
      setCurrentIndex(initialIndex);
    }
  }, [isOpen, initialIndex]);

  // Return focus to trigger when closing
  const handleClose = useCallback(() => {
    onClose();
    // Use setTimeout to allow dialog to close first
    setTimeout(() => {
      triggerRef.current?.focus();
    }, 0);
  }, [onClose]);

  const goToPrevious = useCallback(() => {
    setIsImageLoading(true);
    setCurrentIndex((prev) =>
      prev === 0 ? photos.length - 1 : prev - 1
    );
  }, [photos.length]);

  const goToNext = useCallback(() => {
    setIsImageLoading(true);
    setCurrentIndex((prev) =>
      prev === photos.length - 1 ? 0 : prev + 1
    );
  }, [photos.length]);

  // Swipe handlers
  const swipeHandlers = useSwipe({
    onSwipeLeft: goToNext,
    onSwipeRight: goToPrevious,
    threshold: 50,
  });

  // Keyboard navigation (Escape is handled by Radix Dialog)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          goToPrevious();
          break;
        case 'ArrowRight':
          e.preventDefault();
          goToNext();
          break;
        // Note: Escape is handled by Radix Dialog
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, goToPrevious, goToNext]);

  if (photos.length === 0) return null;

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    swipeHandlers.onTouchStart(e);
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    swipeHandlers.onTouchMove(e);
  };

  const handleTouchEnd = () => {
    swipeHandlers.onTouchEnd();
  };

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-50 bg-black/95 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          onClick={handleClose}
        />
        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex items-center justify-center focus:outline-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">
            {restaurantName} Photo Gallery
          </DialogPrimitive.Title>

          {/* Close button */}
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-4 right-4 z-50 text-white hover:bg-white/20 h-10 w-10"
            onClick={handleClose}
            aria-label="Close gallery"
          >
            <X className="h-6 w-6" />
          </Button>

          {/* Photo counter */}
          <div
            className="absolute top-4 left-4 z-50 text-white text-sm font-medium"
            aria-live="polite"
          >
            {currentIndex + 1} of {photos.length}
          </div>

          {/* Main image container */}
          <div className="relative w-full h-full flex items-center justify-center p-4 md:p-16">
            {/* Loading skeleton */}
            {isImageLoading && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin" />
              </div>
            )}

            <Image
              src={photos[currentIndex]}
              alt={`${restaurantName} - Photo ${currentIndex + 1} of ${photos.length}`}
              fill
              className={cn(
                "object-contain transition-opacity duration-300",
                isImageLoading ? "opacity-0" : "opacity-100"
              )}
              priority
              sizes="100vw"
              onLoad={() => setIsImageLoading(false)}
              placeholder="blur"
              blurDataURL={BLUR_PLACEHOLDER}
            />
          </div>

          {/* Navigation arrows */}
          {photos.length > 1 && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 h-12 w-12"
                onClick={goToPrevious}
                aria-label="Previous photo"
              >
                <ChevronLeft className="h-8 w-8" />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-50 text-white hover:bg-white/20 h-12 w-12"
                onClick={goToNext}
                aria-label="Next photo"
              >
                <ChevronRight className="h-8 w-8" />
              </Button>
            </>
          )}

          {/* Preload adjacent images for smooth navigation */}
          {photos.length > 1 && (
            <div className="hidden" aria-hidden="true">
              {/* Preload previous image */}
              <Image
                src={photos[currentIndex === 0 ? photos.length - 1 : currentIndex - 1]}
                alt=""
                width={1}
                height={1}
                priority={false}
              />
              {/* Preload next image */}
              <Image
                src={photos[currentIndex === photos.length - 1 ? 0 : currentIndex + 1]}
                alt=""
                width={1}
                height={1}
                priority={false}
              />
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
