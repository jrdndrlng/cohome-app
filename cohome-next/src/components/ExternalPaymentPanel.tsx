import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type PaymentReport = {
  id: string;
  sender_user_id: string;
  receiver_user_id: string;
  amount: number;
  method: string;
  reference: string | null;
  status: 'pending' | 'confirmed' | 'not_received' | 'cancelled';
  created_at: string;
};

type Props = {
  householdId: string | null;
  shareId: string;
  residentUserId: string | null;
  currentUserId: string | null;
  remaining: number;
  chargeTitle: string;
  onUpdated: () => Promise<void>;
};

const METHODS = [
  'Cash App',
  'Apple Cash',
  'PayPal',
  'Venmo',
  'Google Pay',
  'Other',
];

export default function ExternalPaymentPanel({
  householdId,
  shareId,
  residentUserId,
  currentUserId,
  remaining,
  chargeTitle,
  onUpdated,
}: Props) {
  const [reports, setReports] = useState<PaymentReport[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('Cash App');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isPayer = !!currentUserId && residentUserId === currentUserId;

  async function loadReports() {
    if (!householdId) return;

    const { data, error: queryError } = await supabase
      .from('household_external_payment_reports')
      .select('id, sender_user_id, receiver_user_id, amount, method, reference, status, created_at')
      .eq('household_id', householdId)
      .eq('share_id', shareId)
      .order('created_at', { ascending: false });

    if (queryError) {
      setError(queryError.message);
      return;
    }

    setReports((data ?? []) as PaymentReport[]);
  }

  useEffect(() => {
    void loadReports();
  }, [householdId, shareId]);

  async function submitReport() {
    if (!householdId || !isPayer) return;

    const cleanAmount = amount.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(cleanAmount) || Number(cleanAmount) <= 0) {
      setError('Enter a valid payment amount.');
      return;
    }

    if (Number(cleanAmount) > remaining) {
      setError(`The amount cannot exceed the remaining $${remaining.toFixed(2)} balance.`);
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');

    const { error: rpcError } = await supabase.rpc(
      'create_household_external_payment_report',
      {
        p_household_id: householdId,
        p_share_id: shareId,
        p_amount: Number(cleanAmount),
        p_method: method,
        p_reference: reference.trim() || null,
      }
    );

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setAmount('');
      setReference('');
      setExpanded(false);
      setNotice('Payment reported. The recipient has been notified.');
      await loadReports();
    }

    setBusy(false);
  }

  async function respond(reportId: string, confirm: boolean) {
    setBusy(true);
    setError('');
    setNotice('');

    const { error: rpcError } = await supabase.rpc(
      'respond_to_household_external_payment_report',
      {
        p_report_id: reportId,
        p_confirm: confirm,
      }
    );

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setNotice(confirm ? 'Payment confirmed and added to the bill ledger.' : 'Marked as not received.');
      await loadReports();
      if (confirm) await onUpdated();
    }

    setBusy(false);
  }

  async function cancel(reportId: string) {
    setBusy(true);
    setError('');
    setNotice('');

    const { error: rpcError } = await supabase.rpc(
      'cancel_household_external_payment_report',
      { p_report_id: reportId }
    );

    if (rpcError) {
      setError(rpcError.message);
    } else {
      setNotice('Payment report cancelled.');
      await loadReports();
    }

    setBusy(false);
  }

  const visibleReports = reports.filter(
    (report) =>
      report.sender_user_id === currentUserId ||
      report.receiver_user_id === currentUserId
  );

  return (
    <View style={{ gap: 9, marginTop: 7 }}>
      {isPayer && remaining > 0 ? (
        <>
          <Pressable
            onPress={() => {
              setExpanded((value) => !value);
              setAmount(remaining.toFixed(2));
              setError('');
              setNotice('');
            }}
            style={{
              borderWidth: 1,
              borderColor: '#93C5FD',
              backgroundColor: '#EFF6FF',
              borderRadius: 10,
              paddingVertical: 11,
              paddingHorizontal: 12,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: '#1D4ED8', fontWeight: '800', fontSize: 12 }}>
              {expanded ? 'Close payment report' : 'I paid outside Cohome'}
            </Text>
          </Pressable>

          {expanded ? (
            <View style={{
              borderWidth: 1,
              borderColor: '#DBEAFE',
              backgroundColor: '#FFFFFF',
              borderRadius: 11,
              padding: 12,
              gap: 10,
            }}>
              <Text style={{ color: '#172B4D', fontWeight: '800', fontSize: 13 }}>
                Report payment for {chargeTitle}
              </Text>
              <Text style={{ color: '#64748B', fontSize: 11 }}>
                After paying through another app, report it here. The recipient must confirm it before your balance changes.
              </Text>

              <TextInput
                value={amount}
                onChangeText={setAmount}
                placeholder="Amount paid"
                keyboardType="decimal-pad"
                placeholderTextColor="#94A3B8"
                style={{
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 8,
                  padding: 10,
                  color: '#172B4D',
                }}
              />

              <Text style={{ color: '#475569', fontSize: 11, fontWeight: '800' }}>
                PAYMENT METHOD
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                {METHODS.map((item) => (
                  <Pressable
                    key={item}
                    onPress={() => setMethod(item)}
                    style={{
                      borderRadius: 8,
                      paddingVertical: 8,
                      paddingHorizontal: 10,
                      backgroundColor: method === item ? '#DBEAFE' : '#F8FAFC',
                      borderWidth: 1,
                      borderColor: method === item ? '#60A5FA' : '#E2E8F0',
                    }}
                  >
                    <Text style={{
                      color: method === item ? '#1D4ED8' : '#475569',
                      fontWeight: '700',
                      fontSize: 11,
                    }}>
                      {item}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <TextInput
                value={reference}
                onChangeText={setReference}
                placeholder="Optional reference or sender handle"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                style={{
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 8,
                  padding: 10,
                  color: '#172B4D',
                }}
              />

              <Pressable
                onPress={() => void submitReport()}
                disabled={busy}
                style={{
                  backgroundColor: '#2563EB',
                  borderRadius: 9,
                  padding: 12,
                  alignItems: 'center',
                  opacity: busy ? 0.6 : 1,
                }}
              >
                {busy ? <ActivityIndicator color="#FFFFFF" /> : (
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 12 }}>
                    Send payment report
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </>
      ) : null}

      {visibleReports.map((report) => {
        const isReceiver = report.receiver_user_id === currentUserId;
        const isSender = report.sender_user_id === currentUserId;

        return (
          <View
            key={report.id}
            style={{
              backgroundColor: '#F8FAFC',
              borderWidth: 1,
              borderColor: '#E2E8F0',
              borderRadius: 10,
              padding: 11,
              gap: 7,
            }}
          >
            <Text style={{ color: '#172B4D', fontWeight: '800', fontSize: 12 }}>
              External payment · ${Number(report.amount).toFixed(2)}
            </Text>
            <Text style={{ color: '#64748B', fontSize: 11 }}>
              {report.method}
              {report.reference ? ` · ${report.reference}` : ''}
            </Text>
            <Text style={{
              color: report.status === 'confirmed' ? '#1D4ED8'
                : report.status === 'pending' ? '#B45309' : '#64748B',
              fontSize: 11,
              fontWeight: '800',
            }}>
              {report.status === 'confirmed' ? 'Confirmed by recipient'
                : report.status === 'pending' ? 'Awaiting recipient confirmation'
                : report.status === 'not_received' ? 'Recipient marked not received'
                : 'Cancelled'}
            </Text>

            {report.status === 'pending' && isReceiver ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  disabled={busy}
                  onPress={() => void respond(report.id, true)}
                  style={{
                    flex: 1,
                    backgroundColor: '#2563EB',
                    borderRadius: 8,
                    padding: 10,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 11 }}>
                    Mark as received
                  </Text>
                </Pressable>
                <Pressable
                  disabled={busy}
                  onPress={() => void respond(report.id, false)}
                  style={{
                    flex: 1,
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    borderWidth: 1,
                    borderRadius: 8,
                    padding: 10,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#475569', fontWeight: '800', fontSize: 11 }}>
                    Not received
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {report.status === 'pending' && isSender ? (
              <Pressable
                disabled={busy}
                onPress={() => void cancel(report.id)}
                style={{ paddingVertical: 7 }}
              >
                <Text style={{ color: '#64748B', fontSize: 11, fontWeight: '700' }}>
                  Cancel this report
                </Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}

      {error ? (
        <Text style={{ color: '#B91C1C', fontSize: 11 }}>{error}</Text>
      ) : null}
      {notice ? (
        <Text style={{ color: '#1D4ED8', fontSize: 11, fontWeight: '700' }}>
          {notice}
        </Text>
      ) : null}
    </View>
  );
}
