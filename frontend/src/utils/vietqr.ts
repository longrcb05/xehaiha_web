export interface VietQrBankOption {
  id: string;
  name: string;
}

export const VIETQR_BANKS: VietQrBankOption[] = [
  { id: 'MB', name: 'MB Bank (Quân Đội)' },
  { id: 'VCB', name: 'Vietcombank' },
  { id: 'ICB', name: 'VietinBank' },
  { id: 'BIDV', name: 'BIDV' },
  { id: 'TCB', name: 'Techcombank' },
  { id: 'ACB', name: 'ACB (Á Châu)' },
  { id: 'VPB', name: 'VPBank' },
  { id: 'TPB', name: 'TPBank' },
  { id: 'STB', name: 'Sacombank' },
  { id: 'VBA', name: 'Agribank' },
  { id: 'VIB', name: 'VIB' },
  { id: 'HDB', name: 'HDBank' },
  { id: 'SHB', name: 'SHB' },
  { id: 'MSB', name: 'MSB' },
  { id: 'OCB', name: 'OCB' },
];

export function getBankDisplayName(bankId: string): string {
  const found = VIETQR_BANKS.find((b) => b.id.toUpperCase() === bankId.toUpperCase());
  return found ? found.name : bankId.toUpperCase();
}

export function buildTransferMemo(ticketCode: string, phone?: string): string {
  const cleanPhone = (phone || '').replace(/[^\d]/g, '').slice(0, 11);
  return cleanPhone ? `HAIHA ${ticketCode} ${cleanPhone}` : `HAIHA ${ticketCode}`;
}

/**
 * Builds an official VietQR QuickLink image URL:
 * https://img.vietqr.io/image/<BANK_ID>-<ACCOUNT_NO>-<TEMPLATE>.png?amount=<AMOUNT>&addInfo=<INFO>&accountName=<NAME>
 */
export function buildVietQrQuickLink(params: {
  bankId: string;
  accountNo: string;
  accountName: string;
  amount: number;
  addInfo: string;
  template?: 'compact2' | 'compact' | 'qr_only' | 'print';
}): string {
  const bank = encodeURIComponent((params.bankId || 'MB').trim().toUpperCase());
  const acc = encodeURIComponent((params.accountNo || '0777887777').trim());
  const tpl = params.template || 'compact2';
  const qs = new URLSearchParams({
    amount: String(Math.max(0, Math.round(params.amount))),
    addInfo: params.addInfo.trim(),
    accountName: params.accountName.trim().toUpperCase(),
  });
  return `https://img.vietqr.io/image/${bank}-${acc}-${tpl}.png?${qs.toString()}`;
}
