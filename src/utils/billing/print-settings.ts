import { PAPER_SIZES } from '../smart-mailing/model';
import type { BillingKind } from './documents';

export const billingPaperSizes = ['A4', 'F4', 'Letter', 'Legal', 'A5', 'A3'] as const;
type BillingPaper = typeof billingPaperSizes[number];

type Placement = {
  scale: number;
  horizontal: 'left' | 'center' | 'right';
  vertical: 'top' | 'center' | 'bottom';
};

export interface BillingPrintSettings {
  paper: BillingPaper;
  landscape: boolean;
  margins: { top: number; right: number; bottom: number; left: number };
  placement: Record<BillingKind, Placement>;
  receiptsPerSheet: 1 | 2;
  receiptGap: number;
  cutLine: boolean;
  grouping: 'invoice' | 'kind';
  kinds: readonly BillingKind[];
}

export const billingPacketOrder = ['tanda-terima', 'kwitansi', 'billing'] as const satisfies readonly BillingKind[];
const defaultPlacement: Placement = { scale: 100, horizontal: 'center', vertical: 'top' };

export const defaultBillingPrintSettings: BillingPrintSettings = {
  paper: 'A4',
  landscape: false,
  margins: { top: 7, right: 8, bottom: 7, left: 8 },
  placement: { billing: defaultPlacement, kwitansi: defaultPlacement, 'tanda-terima': defaultPlacement },
  receiptsPerSheet: 2,
  receiptGap: 0,
  cutLine: true,
  grouping: 'invoice',
  kinds: billingPacketOrder,
};

export function billingPaperDimensions(settings: BillingPrintSettings) {
  const [width, height] = PAPER_SIZES[settings.paper];
  return settings.landscape ? { width: height, height: width } : { width, height };
}

export function billingSlots(settings: BillingPrintSettings, kind: BillingKind) {
  return kind === 'kwitansi' ? settings.receiptsPerSheet : 1;
}

export function billingPacketGroupsByKind(settings: BillingPrintSettings) {
  return settings.kinds.length === 1 || settings.grouping === 'kind';
}
