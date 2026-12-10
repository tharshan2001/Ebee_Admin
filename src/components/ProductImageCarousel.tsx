'use client';

import * as React from 'react';
import { motion, type Transition } from 'motion/react';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type ProductImageCarouselProps = {
  images: string[];
  productName: string;
  onIndexChange?: (index: number) => void;
  selectedIndex?: number;
};

type EmblaControls = {
  selectedIndex: number;
  scrollSnaps: number[];
  prevDisabled: boolean;
  nextDisabled: boolean;
  onDotClick: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
};

const transition: Transition = {
  type: 'spring',
  stiffness: 240,
  damping: 24,
  mass: 1,
};

const useEmblaControls = (emblaApi: any): EmblaControls => {
  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [scrollSnaps, setScrollSnaps] = React.useState<number[]>([]);
  const [prevDisabled, setPrevDisabled] = React.useState(true);
  const [nextDisabled, setNextDisabled] = React.useState(true);

  const onDotClick = React.useCallback(
    (index: number) => emblaApi?.scrollTo(index),
    [emblaApi],
  );

  const onPrev = React.useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const onNext = React.useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const updateSelectionState = (api: any) => {
    setSelectedIndex(api.selectedScrollSnap());
    setPrevDisabled(!api.canScrollPrev());
    setNextDisabled(!api.canScrollNext());
  };

  const onInit = React.useCallback((api: any) => {
    setScrollSnaps(api.scrollSnapList());
    updateSelectionState(api);
  }, []);

  const onSelect = React.useCallback((api: any) => {
    updateSelectionState(api);
  }, []);

  React.useEffect(() => {
    if (!emblaApi) return;

    onInit(emblaApi);
    emblaApi.on('reInit', onInit).on('select', onSelect);

    return () => {
      emblaApi.off('reInit', onInit).off('select', onSelect);
    };
  }, [emblaApi, onInit, onSelect]);

  return {
    selectedIndex,
    scrollSnaps,
    prevDisabled,
    nextDisabled,
    onDotClick,
    onPrev,
    onNext,
  };
};

function ProductImageCarousel({ images, productName, onIndexChange, selectedIndex: externalSelectedIndex }: ProductImageCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const {
    selectedIndex,
    scrollSnaps,
    prevDisabled,
    nextDisabled,
    onDotClick,
    onPrev,
    onNext,
  } = useEmblaControls(emblaApi);

  React.useEffect(() => {
    if (onIndexChange && selectedIndex !== undefined) {
      onIndexChange(selectedIndex);
    }
  }, [selectedIndex, onIndexChange]);

  React.useEffect(() => {
    if (emblaApi && externalSelectedIndex !== undefined && externalSelectedIndex !== selectedIndex) {
      emblaApi.scrollTo(externalSelectedIndex);
    }
  }, [externalSelectedIndex, emblaApi, selectedIndex]);

  if (images.length === 0) {
    return null;
  }

  return (
    <div className="relative w-full h-full">
      <div className="overflow-hidden h-full" ref={emblaRef}>
        <div className="flex touch-pan-y touch-pinch-zoom h-full">
          {images.map((url, index) => {
            const isActive = index === selectedIndex;

            return (
              <motion.div
                key={index}
                className="mr-[var(--slide-spacing)] basis-full flex-none h-full"
                initial={false}
                animate={{
                  opacity: isActive ? 1 : 0.7,
                }}
                transition={transition}
              >
                <div className="h-full flex items-center justify-center">
                  <motion.img
                    src={url}
                    alt={`${productName} ${index + 1}`}
                    className="h-full w-full object-cover shrink-0"
                    initial={false}
                    animate={{
                      scale: isActive ? 1 : 0.95,
                    }}
                    transition={transition}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {images.length > 1 && !onIndexChange && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex items-center gap-2">
          <Button aria-label="Previous"
            variant="ghost"
            size="icon"
            onClick={onPrev}
            disabled={prevDisabled}
            className="size-8 rounded-full bg-background/80 hover:bg-background"
          >
            <ChevronLeft className="size-4" />
          </Button>

          <div className="flex items-center gap-1.5">
            {scrollSnaps.map((_, index) => (
              <motion.button
                key={index}
                type="button"
                onClick={() => onDotClick(index)}
                layout
                initial={false}
                className={cn(
                  'rounded-full border-none cursor-pointer',
                  index === selectedIndex ? 'bg-primary' : 'bg-muted-foreground/30'
                )}
                animate={{
                  width: index === selectedIndex ? 24 : 8,
                  height: 8,
                }}
                transition={transition}
              />
            ))}
          </div>

          <Button aria-label="Next"
            variant="ghost"
            size="icon"
            onClick={onNext}
            disabled={nextDisabled}
            className="size-8 rounded-full bg-background/80 hover:bg-background"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}

export { ProductImageCarousel };
