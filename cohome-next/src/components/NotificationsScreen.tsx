import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type Category =
  | 'chores'
  | 'bills'
  | 'maintenance'
  | 'inventory'
  | 'announcements';

type Notice = {
  id: string;
  category: Category;
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
  source_type: string;
  source_id: string;
};

type Preferences = Record<Category, boolean>;

type Props = {
  householdId: string;
  userId: string;
  onOpenNotice: (category: Category) => void;
};

const CATEGORIES: Category[] = [
  'chores',
  'bills',
  'maintenance',
  'inventory',
  'announcements',
];

const DEFAULT_PREFERENCES: Preferences = {
  chores: true,
  bills: true,
  maintenance: true,
  inventory: true,
  announcements: true,
};

const BLUE = '#2563EB';
const PALE = '#F3F8FF';
const BORDER = '#DBEAFE';
const MUTED = '#64748B';
const DARK = '#172B4D';

function localDateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function daysFromToday(dateString: string) {
  const target = new Date(`${dateString}T12:00:00`);
  const today = new Date(`${localDateString()}T12:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function dateDescription(dateString: string) {
  const days = daysFromToday(dateString);
  if (days < 0) return `${Math.abs(days)} day(s) overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

function categoryLabel(category: Category) {
  return {
    chores: 'CHORES',
    bills: 'BILLS',
    maintenance: 'MAINTENANCE',
    inventory: 'INVENTORY',
    announcements: 'ANNOUNCEMENTS',
  }[category];
}

function categoryGlyph(category: Category) {
  return {
    chores: '✓',
    bills: '$',
    maintenance: '⌂',
    inventory: '▤',
    announcements: '✦',
  }[category];
}

export default function NotificationsScreen({ householdId, userId, onOpenNotice }: Props) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [preferences, setPreferences] =
    useState<Preferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [savingPreference, setSavingPreference] = useState(false);
  const [message, setMessage] = useState('');
  const [showPreferences, setShowPreferences] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const loadPreferences = useCallback(async () => {
    const { data, error } = await supabase
      .from('household_notification_preferences')
      .select('chores, bills, maintenance, inventory, announcements')
      .eq('household_id', householdId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;

    if (data) {
      setPreferences({
        chores: data.chores ?? true,
        bills: data.bills ?? true,
        maintenance: data.maintenance ?? true,
        inventory: data.inventory ?? true,
        announcements: data.announcements ?? true,
      });
    } else {
      setPreferences(DEFAULT_PREFERENCES);
    }
  }, [householdId, userId]);

  const loadNotifications = useCallback(async () => {
    if (!householdId || !userId) return;

    setLoading(true);
    setMessage('');

    try {
      await loadPreferences();
      const { error: generationError } = await supabase.rpc(
        'generate_household_notifications',
        { p_household_id: householdId }
      );

      if (generationError) throw generationError;

      const { data, error } = await supabase
        .from('household_notifications')
        .select('id, category, title, body, created_at, read_at, source_type, source_id')
        .eq('household_id', householdId)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(150);

      if (error) throw error;
      setNotices((data ?? []) as Notice[]);
    } catch (error) {
      console.error('Notifications load failed:', error);

      const dbError = error as {
        message?: string;
        code?: string;
        details?: string;
        hint?: string;
      };

      setMessage(
        [
          dbError?.message || 'Could not load notifications.',
          dbError?.code ? `Code: ${dbError.code}` : '',
          dbError?.details ? `Details: ${dbError.details}` : '',
          dbError?.hint ? `Hint: ${dbError.hint}` : '',
        ].filter(Boolean).join(' · ')
      );
    } finally {
      setLoading(false);
    }
  }, [householdId, userId, loadPreferences]);

  useEffect(() => {
    void loadNotifications();

    if (!householdId || !userId) return;

    const channel = supabase
      .channel(`household-notifications-${householdId}-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'household_notifications',
          filter: `household_id=eq.${householdId}`,
        },
        () => {
          void loadNotifications();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [householdId, userId, loadNotifications]);

  async function markRead(notice: Notice) {
    if (notice.read_at) return;

    const timestamp = new Date().toISOString();
    setNotices((current) =>
      current.map((item) =>
        item.id === notice.id ? { ...item, read_at: timestamp } : item
      )
    );

    const { error } = await supabase
      .from('household_notifications')
      .update({ read_at: timestamp })
      .eq('id', notice.id)
      .eq('user_id', userId);

    if (error) {
      setMessage(error.message);
      void loadNotifications();
    }
  }

  async function markAllRead() {
    const timestamp = new Date().toISOString();

    setNotices((current) =>
      current.map((item) => ({ ...item, read_at: item.read_at || timestamp }))
    );

    const { error } = await supabase
      .from('household_notifications')
      .update({ read_at: timestamp })
      .eq('household_id', householdId)
      .eq('user_id', userId)
      .is('read_at', null);

    if (error) {
      setMessage(error.message);
      void loadNotifications();
    }
  }

  async function togglePreference(category: Category) {
    const next = { ...preferences, [category]: !preferences[category] };
    setPreferences(next);
    setSavingPreference(true);
    setMessage('');

    const { error } = await supabase
      .from('household_notification_preferences')
      .upsert(
        {
          household_id: householdId,
          user_id: userId,
          ...next,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'household_id,user_id' }
      );

    if (error) {
      setMessage(error.message);
      setPreferences(preferences);
    }

    setSavingPreference(false);
  }

  const unreadCount = notices.filter((item) => !item.read_at).length;
  const visibleNotices = notices.filter(
    (item) => filter === 'all' || !item.read_at
  );

  return (
    <View style={{ gap: 16 }}>
      <View style={{
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: BORDER,
        borderRadius: 20,
        padding: 20,
      }}>
        <View style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: MUTED, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 }}>
              YOUR HOUSEHOLD UPDATES
            </Text>
            <Text style={{ color: DARK, fontSize: 23, fontWeight: '800', marginTop: 5 }}>
              Notifications
            </Text>
            <Text style={{ color: MUTED, fontSize: 13, marginTop: 5 }}>
              Important reminders and activity, all in one place.
            </Text>
          </View>
          <View style={{
            width: 54,
            height: 54,
            borderRadius: 17,
            backgroundColor: PALE,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <Text style={{ fontSize: 25, color: BLUE }}>♢</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
          <View style={{ flex: 1, backgroundColor: PALE, borderRadius: 13, padding: 13 }}>
            <Text style={{ color: BLUE, fontSize: 23, fontWeight: '800' }}>
              {unreadCount}
            </Text>
            <Text style={{ color: MUTED, fontSize: 11, fontWeight: '700' }}>
              UNREAD
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: PALE, borderRadius: 13, padding: 13 }}>
            <Text style={{ color: DARK, fontSize: 23, fontWeight: '800' }}>
              {notices.length}
            </Text>
            <Text style={{ color: MUTED, fontSize: 11, fontWeight: '700' }}>
              TOTAL ALERTS
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 16 }}>
          <Pressable
            onPress={() => setFilter('all')}
            style={{
              backgroundColor: filter === 'all' ? BLUE : PALE,
              borderRadius: 22,
              paddingHorizontal: 15,
              paddingVertical: 9,
            }}
          >
            <Text style={{ color: filter === 'all' ? '#FFFFFF' : BLUE, fontSize: 12, fontWeight: '800' }}>
              All
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setFilter('unread')}
            style={{
              backgroundColor: filter === 'unread' ? BLUE : PALE,
              borderRadius: 22,
              paddingHorizontal: 15,
              paddingVertical: 9,
            }}
          >
            <Text style={{ color: filter === 'unread' ? '#FFFFFF' : BLUE, fontSize: 12, fontWeight: '800' }}>
              Unread
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void loadNotifications()}
            style={{ backgroundColor: PALE, borderRadius: 22, paddingHorizontal: 15, paddingVertical: 9 }}
          >
            <Text style={{ color: BLUE, fontSize: 12, fontWeight: '800' }}>
              ↻ Refresh
            </Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Pressable
            onPress={() => setShowPreferences((value) => !value)}
            style={{ flex: 1, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: BORDER, alignItems: 'center' }}
          >
            <Text style={{ color: BLUE, fontSize: 12, fontWeight: '800' }}>
              {showPreferences ? 'Hide preferences' : 'Notification preferences'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void markAllRead()}
            disabled={unreadCount === 0}
            style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: unreadCount ? PALE : '#F8FAFC', alignItems: 'center' }}
          >
            <Text style={{ color: unreadCount ? BLUE : MUTED, fontSize: 12, fontWeight: '800' }}>
              Mark all read
            </Text>
          </Pressable>
        </View>
      </View>

      {showPreferences ? (
        <View style={{
          backgroundColor: '#FFFFFF',
          borderWidth: 1,
          borderColor: BORDER,
          borderRadius: 18,
          padding: 18,
        }}>
          <Text style={{ color: DARK, fontSize: 17, fontWeight: '800' }}>
            Your preferences
          </Text>
          <Text style={{ color: MUTED, fontSize: 12, marginTop: 5, marginBottom: 12 }}>
            Choose which reminders appear in your notification center.
          </Text>
          {CATEGORIES.map((category) => (
            <Pressable
              key={category}
              onPress={() => void togglePreference(category)}
              disabled={savingPreference}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 13,
                borderTopWidth: 1,
                borderTopColor: '#EEF2F7',
              }}
            >
              <Text style={{ color: DARK, fontSize: 13, fontWeight: '700' }}>
                {categoryLabel(category)}
              </Text>
              <View style={{
                width: 43,
                height: 25,
                borderRadius: 15,
                backgroundColor: preferences[category] ? BLUE : '#CBD5E1',
                justifyContent: 'center',
                paddingHorizontal: 3,
                alignItems: preferences[category] ? 'flex-end' : 'flex-start',
              }}>
                <View style={{ width: 19, height: 19, borderRadius: 10, backgroundColor: '#FFFFFF' }} />
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {message ? (
        <Text style={{ color: '#B42318', fontSize: 12, paddingHorizontal: 3 }}>
          {message}
        </Text>
      ) : null}

      <View style={{
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: BORDER,
        borderRadius: 18,
        padding: 18,
      }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <Text style={{ color: DARK, fontSize: 17, fontWeight: '800' }}>
            Your updates
          </Text>
          <Text style={{ color: MUTED, fontSize: 11 }}>
            {visibleNotices.length} shown
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color={BLUE} style={{ padding: 25 }} />
        ) : visibleNotices.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 30 }}>
            <Text style={{ fontSize: 32, color: BLUE }}>✓</Text>
            <Text style={{ color: DARK, fontSize: 16, fontWeight: '800', marginTop: 9 }}>
              {filter === 'unread' ? 'You are all caught up!' : 'Nothing needs your attention.'}
            </Text>
            <Text style={{ color: MUTED, fontSize: 12, textAlign: 'center', marginTop: 5 }}>
              New reminders and household updates will appear here.
            </Text>
          </View>
        ) : (
          <ScrollView nestedScrollEnabled style={{ maxHeight: 680 }}>
            {visibleNotices.map((notice, index) => (
              <Pressable
                key={notice.id}
                onPress={() => {
                  void markRead(notice);
                  onOpenNotice(notice.category);
                }}
                style={{
                  flexDirection: 'row',
                  gap: 12,
                  paddingVertical: 14,
                  borderTopWidth: index === 0 ? 0 : 1,
                  borderTopColor: '#EEF2F7',
                  backgroundColor: notice.read_at ? '#FFFFFF' : '#F8FBFF',
                }}
              >
                <View style={{
                  width: 40,
                  height: 40,
                  borderRadius: 13,
                  backgroundColor: PALE,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <Text style={{ color: BLUE, fontSize: 18, fontWeight: '800' }}>
                    {categoryGlyph(notice.category)}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                    <Text style={{ color: BLUE, fontSize: 9, fontWeight: '800', letterSpacing: 0.7 }}>
                      {categoryLabel(notice.category)}
                    </Text>
                    {!notice.read_at ? (
                      <View style={{ width: 6, height: 6, borderRadius: 4, backgroundColor: BLUE }} />
                    ) : null}
                  </View>
                  <Text style={{ color: DARK, fontSize: 14, fontWeight: notice.read_at ? '600' : '800', marginTop: 4 }}>
                    {notice.title}
                  </Text>
                  <Text style={{ color: MUTED, fontSize: 12, lineHeight: 18, marginTop: 4 }}>
                    {notice.body}
                  </Text>
                  <Text style={{ color: '#94A3B8', fontSize: 10, marginTop: 6 }}>
                    {new Date(notice.created_at).toLocaleString()}
                    {!notice.read_at ? '  ·  Tap to mark read' : ''}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>
    </View>
  );
}
