import { Alert, Linking } from 'react-native';
export type PaymentHandles = { cashapp_handle?: string | null; venmo_handle?: string | null; googlepay_handle?: string | null };
export const normalizeHandle = (v: string) => v.trim().replace(/^[$@]+/, '').replace(/\s+/g, '');
export const cashAppUrl = (h: string, amount: number) => 'https://cash.app/$' + normalizeHandle(h) + '/' + amount.toFixed(2);
export const venmoUrl = (h: string, amount: number, note = 'Cohome bill') => 'https://venmo.com/' + normalizeHandle(h) + '?txn=pay&amount=' + amount.toFixed(2) + '&note=' + encodeURIComponent(note);
export async function openPayUrl(url: string, label: string) {
  try { const ok = await Linking.canOpenURL(url); if (!ok) throw new Error('unsupported'); await Linking.openURL(url); }
  catch { Alert.alert(label, 'Could not open the payment app. Link: ' + url); }
}
