'use client';

import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ToggleGroup,
  ToggleGroupItem,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAppConfigContext } from '@/platform/react';

export interface RatingDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RatingDialog({ isOpen, onOpenChange }: RatingDialogProps) {
  const t = useTranslations('support.rating');
  const config = useAppConfigContext();
  const [rating, setRating] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (rating === null) {
      return;
    }

    setSubmitted(true);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[425px]"
        data-track-section="support:rating"
      >
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-center py-4 gap-5">
          {/* 230 x 380 */}
          <div className="h-20 w-12 md:h-28 md:w-17 mb-4 shrink-0 dark:drop-shadow-green-500/50 dark:drop-shadow-lg">
            <DotLottieReact
              src={config.support.assets.ratingAnimation}
              loop
              autoplay
            />
          </div>
          {submitted ? (
            <p className="text-center font-bold text-lg animate-bounce">
              {t('thanks')}
            </p>
          ) : (
            <div className="flex flex-col items-center gap-4 w-full shrink">
              <ToggleGroup
                value={rating !== null ? [String(rating)] : []}
                data-track-control="support:rating"
                data-track-section="support:rating"
                onValueChange={(value) => {
                  const next = value[0];
                  if (next) {
                    setRating(Number(next));
                  }
                }}
                className="grid w-full grid-cols-5 gap-2"
              >
                {[1, 2, 3, 4, 5].map((num) => (
                  <ToggleGroupItem
                    key={num}
                    value={String(num)}
                    variant="outline"
                    size="lg"
                    className="w-full p-0 text-lg font-bold transition-all aria-pressed:scale-110 aria-pressed:ring-2 aria-pressed:ring-primary md:h-12"
                    disabled={num < 4}
                  >
                    {num}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              <div className="flex justify-between w-full text-xs text-muted-foreground px-1">
                <span>{t('low')}</span>
                <span>{t('high')}</span>
              </div>
            </div>
          )}
        </div>
        {!submitted && (
          <DialogFooter>
            <Button
              disabled={rating === null}
              onClick={handleSubmit}
              className="w-full text-lg md:h-12"
              data-track="rating:submit"
            >
              {t('submit')}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
