"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useIsMobile } from '@/hooks/use-mobile';
import { useMounted } from '@/hooks/use-mounted';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from '@/components/ui/carousel';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Skeleton } from '../ui/skeleton';
import { X } from 'lucide-react';

interface GuideDialogProps {
  fileNumber: number;
  fileType: string;
  text: string;
  images: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const numberSymbolMap: { [key: number]: string } = {
  1: '①', 2: '②', 3: '③', 4: '④', 5: '⑤', 6: '⑥', 7: '⑦'
};

export function GuideDialog({ fileNumber, fileType, text, images, open, onOpenChange }: GuideDialogProps) {
  const isMobile = useIsMobile();
  const isMounted = useMounted();
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [count, setCount] = useState(0);
  const [imageLoadingStates, setImageLoadingStates] = useState<Record<string, boolean>>({});
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  useEffect(() => {
    if (!api) {
      return;
    }
    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap() + 1);
    api.on('select', () => {
      setCurrent(api.selectedScrollSnap() + 1);
    });
  }, [api]);

  useEffect(() => {
    const initialLoadingStates = images.reduce((acc, src) => {
      acc[src] = true;
      return acc;
    }, {} as Record<string, boolean>);
    setImageLoadingStates(initialLoadingStates);
  }, [images]);

  useEffect(() => {
    if (!open) {
      setZoomedImage(null);
    }
  }, [open]);

  const handleImageLoad = (src: string) => {
    setImageLoadingStates(prev => ({ ...prev, [src]: false }));
  };

  const hasImages = images.length > 0;
  const title = `${numberSymbolMap[fileNumber] || fileNumber} ${fileType} 작성 가이드`;

  if (!isMounted) {
    return null;
  }

  const content = (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground whitespace-pre-wrap font-mono">{text}</p>
      {hasImages && (
        <Carousel setApi={setApi} className="w-full">
          <CarouselContent>
            {images.map((imgSrc, index) => (
              <CarouselItem key={index}>
                <Card>
                  <CardContent className="flex aspect-video items-center justify-center p-0 overflow-hidden rounded-lg bg-muted">
                    {imageLoadingStates[imgSrc] && <Skeleton className="h-full w-full" />}
                    <div
                      className="w-full h-full block relative cursor-zoom-in"
                      onClick={() => setZoomedImage(imgSrc)}
                    >
                      <Image
                        src={imgSrc}
                        alt={`${fileType} 가이드 이미지 ${index + 1}`}
                        fill
                        style={{ objectFit: 'contain' }}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className={cn(
                          "transition-opacity duration-300",
                          imageLoadingStates[imgSrc] ? 'opacity-0' : 'opacity-100'
                        )}
                        onLoadingComplete={() => handleImageLoad(imgSrc)}
                      />
                    </div>
                  </CardContent>
                </Card>
              </CarouselItem>
            ))}
          </CarouselContent>
          {images.length > 1 && (
            <>
              <CarouselPrevious className="absolute left-2" />
              <CarouselNext className="absolute right-2" />
              <div className="py-2 text-center text-sm text-muted-foreground">
                {current} / {count}
              </div>
            </>
          )}
        </Carousel>
      )}
    </div>
  );

  const MainComponent = isMobile ? (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[80vh] flex flex-col">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        <div className="overflow-y-auto pr-4">{content}</div>
      </SheetContent>
    </Sheet>
  ) : (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
  
  return (
    <>
      {MainComponent}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setZoomedImage(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="zoomed-image-label"
        >
          <button
            className="absolute top-4 right-4 text-white z-[101] rounded-full bg-black/50 p-1 transition-opacity hover:opacity-80"
            onClick={() => setZoomedImage(null)}
            aria-label="이미지 닫기"
          >
            <X className="h-6 w-6" />
          </button>
          
          <div
            className="relative w-full h-full max-w-6xl max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <span id="zoomed-image-label" className="sr-only">확대된 가이드 이미지</span>
            <Image
              src={zoomedImage}
              alt="확대된 가이드 이미지"
              fill
              style={{ objectFit: 'contain' }}
              sizes="100vw"
            />
          </div>
        </div>
      )}
    </>
  );
}
