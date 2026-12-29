import type { LoanMilestoneId, LoanOfferId } from '#/game/types';

export interface LoanOffer {
  id: LoanOfferId;
  principal: number;
  garnishRate: number;
  milestones: readonly { id: LoanMilestoneId; threshold: number }[];
}

/**
 * Optional loans the player can take from the Loan drawer. Up to three loans
 * can be stacked per run; every unpaid loan takes its garnish from each sale.
 */
export const LOAN_OFFERS: Record<LoanOfferId, LoanOffer> = {
  small: {
    id: 'small',
    principal: 1_000,
    garnishRate: 0.15,
    milestones: [
      { id: 'coopYard', threshold: 250 },
      { id: 'pond', threshold: 500 },
      { id: 'barn', threshold: 750 },
      { id: 'land', threshold: 1_000 },
    ],
  },
  medium: {
    id: 'medium',
    principal: 3_000,
    garnishRate: 0.25,
    milestones: [
      { id: 'coopYard', threshold: 600 },
      { id: 'pond', threshold: 1_200 },
      { id: 'barn', threshold: 2_100 },
      { id: 'land', threshold: 3_000 },
    ],
  },
  large: {
    id: 'large',
    principal: 7_000,
    garnishRate: 0.3,
    milestones: [
      { id: 'coopYard', threshold: 1_500 },
      { id: 'pond', threshold: 3_000 },
      { id: 'barn', threshold: 5_000 },
      { id: 'land', threshold: 7_000 },
    ],
  },
};

export const LOAN_OFFER_ORDER: readonly LoanOfferId[] = [
  'small',
  'medium',
  'large',
];

export const MAX_LOANS = LOAN_OFFER_ORDER.length;
