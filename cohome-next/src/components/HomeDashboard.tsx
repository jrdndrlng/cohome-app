import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
type Props = { userId?: string; householdId?: string; householdName?: string; name?: string; onNavigate: (s: string) => void };
const dayMs = 86400000;
const startOfWeek = (d: Date) => { const x = new Date(d); x.setHours(0,0,0,0); const diff = (x.getDay() + 6) % 7; return new Date(x.getTime() - diff * dayMs); };
const isoDay = (d: Date) => d.toISOString().slice(0,10);
export default function HomeDashboard({ userId, householdId, householdName, name, onNavigate }: Props) {
  const [post, setPost] = useState<any>(null); const [chores, setChores] = useState<any[]>([]); const [doneIds, setDoneIds] = useState<Set<string>>(new Set()); const [owe, setOwe] = useState(0); const [selected, setSelected] = useState(isoDay(new Date()));
  const now = new Date(); const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const week = useMemo(() => { const s = startOfWeek(now); return Array.from({length:7},(_,i)=>new Date(s.getTime()+i*dayMs)); }, []);
  useEffect(() => { if (!householdId) return; (async () => {
    const b = await supabase.from('household_bulletin_posts').select('*').eq('household_id', householdId).order('created_at',{ascending:false}).limit(10);
    if (b.data?.length) setPost(b.data.find((p:any)=>p.is_pinned||p.pinned) ?? b.data[0]);
    const c = await supabase.from('household_chores').select('*').eq('household_id', householdId);
    if (c.data) setChores(c.data);
    const comp = await supabase.from('chore_completions').select('*').eq('household_id', householdId);
    if (comp.data) setDoneIds(new Set(comp.data.map((x:any)=>String(x.chore_id))));
    if (userId) { const sh = await supabase.from('bill_shares').select('*').eq('user_id', userId);
      if (sh.data) setOwe(sh.data.filter((x:any)=>x.status!=='paid').reduce((sum:number,x:any)=>sum+Math.max(0,Number(x.amount_owed??x.amount??0)-Number(x.amount_paid??0)),0)); }
  })(); }, [householdId, userId]);
  const myChores = chores.filter((c:any)=>!userId || c.assigned_to===userId || c.assignee_id===userId || c.user_id===userId);
  const choreDay = (c:any) => String(c.due_date ?? c.scheduled_date ?? c.next_due_at ?? '').slice(0,10);
  const visible = myChores.filter((c:any)=>!choreDay(c) || choreDay(c)===selected);
  const todayChores = chores.filter((c:any)=>choreDay(c)===isoDay(now));
  const houseDone = todayChores.filter((c:any)=>doneIds.has(String(c.id))).length;
  const toggle = async (c:any) => { const id=String(c.id); const next=new Set(doneIds); const was=next.has(id); was?next.delete(id):next.add(id); setDoneIds(next);
    try { if (was) await supabase.from('chore_completions').delete().eq('chore_id', c.id).eq('user_id', userId);
      else await supabase.from('chore_completions').insert({ chore_id:c.id, user_id:userId, household_id:householdId, completed_at:new Date().toISOString() }); } catch {} };
  return (<View style={s.wrap}>
    <Text style={s.greet}>{greeting}{name ? ', '+name : ''}</Text>
    <Text style={s.sub}>{now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}{householdName ? ' \u00b7 '+householdName : ''}</Text>
    <Pressable style={s.card} onPress={()=>onNavigate('Bulletin')}><Text style={s.label}>Bulletin</Text><Text style={s.title}>{post ? (post.title ?? post.body ?? post.content ?? 'Pinned post') : 'Nothing pinned yet'}</Text>{post?.body ? <Text style={s.body} numberOfLines={2}>{post.body}</Text> : null}</Pressable>
    <View style={s.card}><Text style={s.label}>Your week</Text><View style={s.week}>{week.map((d,i)=>{ const key=isoDay(d); const has=myChores.some((c:any)=>choreDay(c)===key); return (<Pressable key={key} onPress={()=>setSelected(key)} style={[s.day, key===isoDay(now)&&s.today, key===selected&&s.selected]}><Text style={s.dayName}>{'MTWTFSS'[i]}</Text><Text style={s.dayNum}>{d.getDate()}</Text><Text style={s.dot}>{has?'\u2022':' '}</Text></Pressable>); })}</View></View>
    <View style={s.card}><Text style={s.label}>Your chores this week</Text>{visible.length===0 ? <Text style={s.body}>No chores this week</Text> : visible.map((c:any)=>(<Pressable key={String(c.id)} style={s.chore} onPress={()=>toggle(c)}><Text style={s.check}>{doneIds.has(String(c.id))?'\u2611':'\u2610'}</Text><Text style={[s.choreText, doneIds.has(String(c.id))&&s.done]}>{c.title ?? c.name ?? 'Chore'}</Text></Pressable>))}</View>
    <View style={s.row}><Pressable style={[s.card,s.half]} onPress={()=>onNavigate('Chores')}><Text style={s.label}>House today</Text><Text style={s.big}>{houseDone} of {todayChores.length} done</Text></Pressable>
    <Pressable style={[s.card,s.half]} onPress={()=>onNavigate('Money')}><Text style={s.label}>You owe</Text><Text style={s.big}>${owe.toFixed(2)}</Text></Pressable></View>
  </View>);
}
const s=StyleSheet.create({wrap:{backgroundColor:'#FBF6EC',padding:16,gap:12},greet:{fontSize:26,fontWeight:'900',color:'#162642'},sub:{color:'#5B6B82',marginBottom:4},card:{backgroundColor:'#fff',borderRadius:18,padding:16,gap:8,shadowColor:'#162642',shadowOpacity:0.06,shadowRadius:8},label:{fontSize:12,fontWeight:'800',letterSpacing:1,textTransform:'uppercase',color:'#2563EB'},title:{fontSize:17,fontWeight:'800',color:'#162642'},body:{color:'#5B6B82'},week:{flexDirection:'row',justifyContent:'space-between'},day:{alignItems:'center',padding:8,borderRadius:12,minWidth:38},today:{backgroundColor:'#E8EEF9'},selected:{borderWidth:2,borderColor:'#2563EB'},dayName:{fontSize:11,color:'#5B6B82',fontWeight:'700'},dayNum:{fontSize:16,fontWeight:'800',color:'#162642'},dot:{color:'#2563EB',fontSize:14},chore:{flexDirection:'row',gap:10,alignItems:'center',paddingVertical:6},check:{fontSize:20,color:'#2563EB'},choreText:{fontSize:15,color:'#162642'},done:{textDecorationLine:'line-through',color:'#8A97A8'},row:{flexDirection:'row',gap:12},half:{flex:1},big:{fontSize:20,fontWeight:'900',color:'#162642'}});
