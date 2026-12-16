'use client';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@maw/ui-lib';
import { cn } from 'cn';
import { useTranslations } from 'next-intl';

type FaqItem = {
  id: string;
  questionKey: AppTranslationKey;
  answerKey: AppTranslationKey;
};

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'balance',
    questionKey: 'donation.faq.items.balance.question',
    answerKey: 'donation.faq.items.balance.answer',
  },
  {
    id: 'money',
    questionKey: 'donation.faq.items.money.question',
    answerKey: 'donation.moneyUsageDescription',
  },
  {
    id: 'sponsors',
    questionKey: 'donation.faq.items.sponsors.question',
    answerKey: 'donation.description',
  },
  {
    id: 'rights',
    questionKey: 'donation.faq.items.rights.question',
    answerKey: 'donation.faq.items.rights.answer',
  },
  {
    id: 'soul',
    questionKey: 'donation.faq.items.soul.question',
    answerKey: 'donation.faq.items.soul.answer',
  },
  {
    id: 'donate',
    questionKey: 'donation.faq.items.donate.question',
    answerKey: 'donation.faq.items.donate.answer',
  },
  {
    id: 'account',
    questionKey: 'donation.faq.items.account.question',
    answerKey: 'donation.faq.items.account.answer',
  },
];

export type DonationFaqProps = {
  className?: string;
};

export function DonationFaq({ className }: DonationFaqProps) {
  const t = useTranslations();

  return (
    <section
      className={cn('flex flex-col gap-2', className)}
      data-track-section="donation:faq"
    >
      <h2>{t('donation.faq.heading')}</h2>
      <Accordion className="w-full">
        {FAQ_ITEMS.map((item) => (
          <AccordionItem key={item.id} value={item.id}>
            <AccordionTrigger
              data-track="donation:faq"
              data-track-key={item.id}
            >
              {t(item.questionKey)}
            </AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              {t.rich(item.answerKey, { br: () => <br /> })}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
