import type { BillingKind } from './documents';

import type { Address, CostCenter } from '../smart-mailing/model';

export interface SavedBillingTemplate {
  id: string;
  kind: BillingKind;
  name: string;
  bytes: ArrayBuffer;
}

export interface BillingMaster {
  /** Previously saved cost centers, migrated to the Smart Mailing workspace. */
  centers?: Record<string, CostCenter>;
  templates: SavedBillingTemplate[];
  chosen: Partial<Record<BillingKind, string>>;
}

export const emptyBillingMaster: BillingMaster = { templates: [], chosen: {} };

export function costCenterCode(row: { costCenter: string; clinic: string }) {
  if (row.costCenter) return row.costCenter;
  const code = /\bKF[.\s-]*(\d+)\b/i.exec(row.clinic)?.[1]
    ?? /^KLINIK\s+(\d{3,4})\b/i.exec(row.clinic)?.[1];
  return code ? `KF.${code}` : row.clinic;
}

export function clinicCostCenterCode(address: Address) {
  const alias = address.fields.alias?.trim() ?? '';
  const number = /^(?:KF[.\s-]*)?(\d{3,4})$/i.exec(alias)?.[1];
  return number ? `KF.${number}` : costCenterCode({ costCenter: '', clinic: address.fields.companyName ?? '' });
}

function transaction(change?: (current: BillingMaster) => BillingMaster): Promise<BillingMaster> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('smart-mailing-billing-master', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('master');
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('Penyimpanan master Billing sedang dibuka di tab lain.'));
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('master', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('master');
      const read = store.get('library');
      let value: BillingMaster;
      read.onsuccess = () => {
        const current = (read.result as BillingMaster | undefined) ?? emptyBillingMaster;
        value = change ? change(current) : current;
        if (change) store.put(value, 'library');
      };
      tx.oncomplete = () => { db.close(); resolve(value); };
      tx.onabort = () => { db.close(); reject(tx.error ?? new Error('Master Billing gagal disimpan.')); };
    };
  });
}

export const readBillingMaster = () => transaction();
export const updateBillingMaster = (change: (current: BillingMaster) => BillingMaster) => transaction(change);
