"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useIsMobile } from '@/hooks/use-mobile';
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
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [count, setCount] = useState(0);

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

  const hasImages = images.length > 0;
  const title = `${numberSymbolMap[fileNumber] || fileNumber} ${fileType} 작성 가이드`;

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
                    <a href={imgSrc} target="_blank" rel="noopener noreferrer" className="w-full h-full block relative">
                      <Image
                        src={imgSrc}
                        alt={`${fileType} 가이드 이미지 ${index + 1}`}
                        fill
                        style={{ objectFit: 'contain' }}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="transition-opacity opacity-0 duration-300"
                        onLoadingComplete={(image) => image.classList.remove('opacity-0')}
                      />
                    </a>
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

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="max-h-[80vh] flex flex-col">
          <SheetHeader>
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto pr-4">{content}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
