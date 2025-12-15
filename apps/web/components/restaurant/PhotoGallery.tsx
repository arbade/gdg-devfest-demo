'use client';

import Image from 'next/image';
import { useState, useRef } from 'react';

import { BLUR_PLACEHOLDER } from '@/lib/constants/images';
import { cn } from '@/lib/utils';

import { PhotoLightbox } from './PhotoLightbox';

interface PhotoGalleryProps {
  photos: string[];
  restaurantName: string;
}

export function PhotoGallery({ photos, restaurantName }: PhotoGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loadedImages, setLoadedImages] = useState<Set<number>>(new Set());
  const triggerRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handlePhotoClick = (index: number) => {
    setSelectedIndex(index);
    setLightboxOpen(true);
  };

  const handleImageLoad = (index: number) => {
    setLoadedImages((prev) => new Set([...prev, index]));
  };

  const handleLightboxClose = () => {
    setLightboxOpen(false);
    // Return focus to the clicked photo
    setTimeout(() => {
      triggerRefs.current[selectedIndex]?.focus();
    }, 0);
  };

  // Empty state
  if (photos.length === 0) {
    return (
      <div
        className="relative aspect-video bg-muted rounded-lg flex items-center justify-center"
        role="img"
        aria-label="No photos available"
      >
        <span className="text-muted-foreground text-sm">No photos available</span>
      </div>
    );
  }

  // Single photo
  if (photos.length === 1) {
    return (
      <>
        <button
          ref={(el) => {
            triggerRefs.current[0] = el;
          }}
          className="relative aspect-video w-full cursor-pointer overflow-hidden rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
          onClick={() => handlePhotoClick(0)}
          aria-label={`View ${restaurantName} photo in gallery`}
        >
          <Image
            src={photos[0]}
            alt={`${restaurantName} - Main photo`}
            fill
            className={cn(
              "object-cover hover:scale-105 transition-transform duration-300",
              loadedImages.has(0) ? "opacity-100" : "opacity-0"
            )}
            priority
            sizes="(max-width: 768px) 100vw, 50vw"
            placeholder="blur"
            blurDataURL={BLUR_PLACEHOLDER}
            onLoad={() => handleImageLoad(0)}
          />
          {!loadedImages.has(0) && (
            <div className="absolute inset-0 bg-muted animate-pulse" />
          )}
        </button>

        <PhotoLightbox
          photos={photos}
          restaurantName={restaurantName}
          isOpen={lightboxOpen}
          onClose={handleLightboxClose}
          initialIndex={selectedIndex}
        />
      </>
    );
  }

  // Multiple photos - grid layout
  const displayPhotos = photos.slice(0, 5);
  const remainingCount = photos.length - 5;

  return (
    <>
      <div className="grid grid-cols-4 grid-rows-2 gap-2 h-64 md:h-80 lg:h-96">
        {/* Hero photo - spans 2x2 on larger screens */}
        <button
          ref={(el) => {
            triggerRefs.current[0] = el;
          }}
          className="col-span-2 row-span-2 relative cursor-pointer overflow-hidden rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
          onClick={() => handlePhotoClick(0)}
          aria-label={`View ${restaurantName} main photo in gallery`}
        >
          <Image
            src={photos[0]}
            alt={`${restaurantName} - Main photo`}
            fill
            className={cn(
              "object-cover hover:scale-105 transition-transform duration-300",
              loadedImages.has(0) ? "opacity-100" : "opacity-0"
            )}
            priority
            sizes="(max-width: 768px) 50vw, 33vw"
            placeholder="blur"
            blurDataURL={BLUR_PLACEHOLDER}
            onLoad={() => handleImageLoad(0)}
          />
          {!loadedImages.has(0) && (
            <div className="absolute inset-0 bg-muted animate-pulse" />
          )}
        </button>

        {/* Thumbnail photos */}
        {displayPhotos.slice(1).map((photo, idx) => {
          const photoIndex = idx + 1;
          const isLastVisible = photoIndex === 4 && remainingCount > 0;

          return (
            <button
              key={photo}
              ref={(el) => {
                triggerRefs.current[photoIndex] = el;
              }}
              className="relative cursor-pointer overflow-hidden rounded-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              onClick={() => handlePhotoClick(photoIndex)}
              aria-label={
                isLastVisible
                  ? `View all ${photos.length} photos`
                  : `View ${restaurantName} photo ${photoIndex + 1} in gallery`
              }
            >
              <Image
                src={photo}
                alt={`${restaurantName} - Photo ${photoIndex + 1}`}
                fill
                className={cn(
                  "object-cover hover:scale-105 transition-transform duration-300",
                  loadedImages.has(photoIndex) ? "opacity-100" : "opacity-0"
                )}
                sizes="(max-width: 768px) 25vw, 16vw"
                placeholder="blur"
                blurDataURL={BLUR_PLACEHOLDER}
                onLoad={() => handleImageLoad(photoIndex)}
              />
              {!loadedImages.has(photoIndex) && (
                <div className="absolute inset-0 bg-muted animate-pulse" />
              )}

              {/* "View more" overlay on last thumbnail */}
              {isLastVisible && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <span className="text-white font-medium text-sm md:text-base">
                    +{remainingCount} more
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      <PhotoLightbox
        photos={photos}
        restaurantName={restaurantName}
        isOpen={lightboxOpen}
        onClose={handleLightboxClose}
        initialIndex={selectedIndex}
      />
    </>
  );
}
