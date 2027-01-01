import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { cashAppUrl, normalizeHandle, openPayUrl, venmoUrl, PaymentHandles } from '../lib/paymentLinks';

export function PaymentHandlesForm({ userId, householdId }: { userId?: string; householdId?: string }) {
  const [cash, setCash] = useState(''); const [venmo, setVenmo] = useState(''); const [gpay, setGpay] = useState('');
  useEffect(() => { if (!userId) return; (async () => {
    const { data } = await supabase.from('household_profiles').select('*').eq('user_id', userId).limit(1);
    const row: any = data?.[0]; if (row) { setCash(row.cashapp_handle ?? ''); setVenmo(row.venmo_handle ?? ''); setGpay(row.googlepay_handle ?? ''); }
  })(); }, [userId]);
  const save = async () => { if (!userId) return;
    const payload = { cashapp_handle: normalizeHandle(cash) || null, venmo_handle: normalizeHandle(venmo) || null, googlepay_handle: normalizeHandle(gpay) || null };
    let q = supabase.from('household_profiles').update(payload).eq('user_id', userId);
    if (householdId) q = q.eq('household_id', householdId);
    const { error } = await q;
    Alert.alert(error ? 'Could not save handles' : 'Payment handles saved', error ? 'If this mentions a missing column, run the payment_handles migration in Supabase first. ' + error.message : undefined);
  };
  return (<View style={s.card}><Text style={s.title}>Payment handles</Text>
    <TextInput style={s.input} placeholder="Cash App $cashtag" value={cash} onChangeText={setCash} autoCapitalize="none" />
    <TextInput style={s.input} placeholder="Venmo @username" value={venmo} onChangeText={setVenmo} autoCapitalize="none" />
    <TextInput style={s.input} placeholder="Google Pay handle" value={gpay} onChangeText={setGpay} autoCapitalize="none" />
    <Pressable style={s.btn} onPress={save}><Text style={s.btnText}>Save payment handles</Text></Pressable></View>);
}

export function PayButtons({ creditorId, amount, note }: { creditorId?: string; amount: number; note?: string }) {
  const [handles, setHandles] = useState<PaymentHandles>({});
  useEffect(() => { if (!creditorId) return; (async () => {
    const { data } = await supabase.from('household_profiles').select('*').eq('user_id', creditorId).limit(1);
    if (data?.[0]) setHandles(data[0] as PaymentHandles);
  })(); }, [creditorId]);
  if (!amount || amount <= 0) return null;
  return (<View style={s.row}>
    {handles.cashapp_handle ? <Pressable style={s.pay} onPress={() => openPayUrl(cashAppUrl(handles.cashapp_handle!, amount), 'Cash App')}><Text style={s.payText}>Pay Cash App</Text></Pressable> : null}
    {handles.venmo_handle ? <Pressable style={s.pay} onPress={() => openPayUrl(venmoUrl(handles.venmo_handle!, amount, note), 'Venmo')}><Text style={s.payText}>Pay Venmo</Text></Pressable> : null}
    {handles.googlepay_handle ? <Pressable style={s.pay} onPress={() => Alert.alert('Google Pay', 'Send $' + amount.toFixed(2) + ' to ' + normalizeHandle(handles.googlepay_handle!) + ' in Google Pay (no amount deep link available).', [{ text: 'Open Google Pay', onPress: () => openPayUrl('https://pay.google.com/', 'Google Pay') }, { text: 'Cancel', style: 'cancel' }])}><Text style={s.payText}>Pay Google Pay</Text></Pressable> : null}
  </View>);
}
const s = StyleSheet.create({ card:{backgroundColor:'#fff',borderRadius:16,padding:16,marginBottom:16,gap:10}, title:{fontSize:16,fontWeight:'800',color:'#162642'}, input:{borderWidth:1,borderColor:'#E5E0D5',borderRadius:10,padding:10}, btn:{backgroundColor:'#2563EB',borderRadius:10,padding:12,alignItems:'center'}, btnText:{color:'#fff',fontWeight:'800'}, row:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:8}, pay:{backgroundColor:'#162642',borderRadius:999,paddingHorizontal:12,paddingVertical:8}, payText:{color:'#fff',fontWeight:'700',fontSize:12} });
