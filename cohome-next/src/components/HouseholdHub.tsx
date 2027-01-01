import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type Props = {
  householdId: string;
  userId: string;
  membershipRole: string | null;
  onAnnouncementBoardLayout?: (y: number) => void;
};

type CalendarEvent = {
  id: string;
  household_id: string;
  title: string;
  description: string | null;
  event_date: string;
  event_time: string | null;
  created_by: string;
  created_at: string;
};

type Announcement = {
  id: string;
  household_id: string;
  title: string;
  body: string;
  is_pinned: boolean;
  created_by: string;
  created_at: string;
};

type AnnouncementComment = {
  id: string;
  announcement_id: string;
  user_id: string;
  body: string;
  created_at: string;
  updated_at: string;
};

type MemberProfile = {
  user_id: string;
  display_name: string;
};

const BLUE = '#2563EB';
const DARK = '#172B4D';
const MUTED = '#64748B';
const BORDER = '#E2EAF5';
const PALE = '#F3F8FF';

function localDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateLabel(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function dayName(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
  });
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]?.toUpperCase()).join('') || '?';
}

function Field({
  value,
  onChangeText,
  placeholder,
  multiline = false,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  multiline?: boolean;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#94A3B8"
      multiline={multiline}
      textAlignVertical={multiline ? 'top' : 'center'}
      style={{
        borderWidth: 1,
        borderColor: BORDER,
        borderRadius: 11,
        backgroundColor: '#FFFFFF',
        color: DARK,
        paddingHorizontal: 12,
        paddingVertical: 11,
        fontSize: 13,
        minHeight: multiline ? 76 : 43,
        marginTop: 8,
      }}
    />
  );
}

function Action({
  label,
  onPress,
  secondary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        backgroundColor: secondary ? '#EFF6FF' : BLUE,
        borderRadius: 10,
        paddingHorizontal: 13,
        paddingVertical: 10,
        opacity: disabled ? 0.55 : 1,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{
        color: secondary ? BLUE : '#FFFFFF',
        fontSize: 12,
        fontWeight: '800',
      }}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function HouseholdHub({
  householdId,
  userId,
  membershipRole,
  onAnnouncementBoardLayout,
}: Props) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [acknowledged, setAcknowledged] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const today = localDate(new Date());
  const [selectedDate, setSelectedDate] = useState(today);

  const [eventTitle, setEventTitle] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventDate, setEventDate] = useState(today);
  const [eventTime, setEventTime] = useState('');
  const [editingEventId, setEditingEventId] = useState<string | null>(null);

  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementBody, setAnnouncementBody] = useState('');

  const [comments, setComments] = useState<AnnouncementComment[]>([]);
  const [expandedComments, setExpandedComments] = useState<string[]>([]);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentBody, setEditingCommentBody] = useState('');

  const isAdmin = membershipRole === 'owner' || membershipRole === 'admin';

  const week = useMemo(() => {
    const start = new Date(`${today}T12:00:00`);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return localDate(date);
    });
  }, [today]);

  const loadHub = useCallback(async () => {
    if (!householdId) return;

    setLoading(true);
    setMessage('');

    try {
      const weekStart = week[0];
      const weekEnd = week[6];

      const [eventResult, announcementResult, memberResult, ackResult] =
        await Promise.all([
          supabase
            .from('household_calendar_events')
            .select('*')
            .eq('household_id', householdId)
            .gte('event_date', weekStart)
            .lte('event_date', weekEnd)
            .order('event_date', { ascending: true })
            .order('event_time', { ascending: true }),

          supabase
            .from('household_announcements')
            .select('*')
            .eq('household_id', householdId)
            .order('is_pinned', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(30),

          supabase
            .from('household_members')
            .select('user_id')
            .eq('household_id', householdId)
            .eq('status', 'active'),

          supabase
            .from('household_announcement_acknowledgements')
            .select('announcement_id')
            .eq('user_id', userId),
        ]);

      if (eventResult.error) throw eventResult.error;
      if (announcementResult.error) throw announcementResult.error;
      if (memberResult.error) throw memberResult.error;
      if (ackResult.error) throw ackResult.error;

      const loadedEvents = (eventResult.data ?? []) as CalendarEvent[];
      const loadedAnnouncements = (announcementResult.data ?? []) as Announcement[];

      let loadedComments: AnnouncementComment[] = [];

      if (loadedAnnouncements.length > 0) {
        const { data: commentData, error: commentError } = await supabase
          .from('household_announcement_comments')
          .select('*')
          .in('announcement_id', loadedAnnouncements.map((item) => item.id))
          .order('created_at', { ascending: true });

        if (commentError) throw commentError;
        loadedComments = (commentData ?? []) as AnnouncementComment[];
      }

      const userIds = [...new Set([
        ...(memberResult.data ?? []).map((member) => member.user_id),
        ...loadedEvents.map((event) => event.created_by),
        ...loadedAnnouncements.map((item) => item.created_by),
        ...loadedComments.map((comment) => comment.user_id),
      ])];

      let profileMap: Record<string, string> = {};

      if (userIds.length > 0) {
        const { data: profileData, error: profileError } = await supabase
          .from('household_profiles')
          .select('user_id, display_name')
          .in('user_id', userIds);

        if (profileError) throw profileError;

        profileMap = Object.fromEntries(
          (profileData ?? []).map((profile: MemberProfile) => [
            profile.user_id,
            profile.display_name?.trim() || 'Household member',
          ])
        );
      }

      setEvents(loadedEvents);
      setAnnouncements(loadedAnnouncements);
      setComments(loadedComments);
      setProfiles(profileMap);
      setAcknowledged(
        (ackResult.data ?? []).map((item) => item.announcement_id)
      );
    } catch (error) {
      console.error('Household Hub load error:', error);

      const details =
        error && typeof error === 'object'
          ? [
              'message' in error ? String(error.message) : '',
              'details' in error ? String(error.details ?? '') : '',
              'hint' in error ? String(error.hint ?? '') : '',
              'code' in error ? `Code: ${String(error.code)}` : '',
            ].filter(Boolean).join(' — ')
          : String(error);

      setMessage(details || 'Could not load the household hub. Check the browser console for details.');
    } finally {
      setLoading(false);
    }
  }, [householdId, userId, week]);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  const selectedEvents = events.filter(
    (event) => event.event_date === selectedDate
  );

  function resetEventForm() {
    setEventTitle('');
    setEventDescription('');
    setEventDate(selectedDate);
    setEventTime('');
    setEditingEventId(null);
  }

  function beginEdit(event: CalendarEvent) {
    setEditingEventId(event.id);
    setEventTitle(event.title);
    setEventDescription(event.description ?? '');
    setEventDate(event.event_date);
    setEventTime(event.event_time ?? '');
    setSelectedDate(event.event_date);
  }

  async function saveEvent() {
    if (!eventTitle.trim()) {
      setMessage('Please enter an event title.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      setMessage('Enter the event date as YYYY-MM-DD.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const payload = {
        household_id: householdId,
        title: eventTitle.trim(),
        description: eventDescription.trim() || null,
        event_date: eventDate,
        event_time: eventTime.trim() || null,
      };

      const result = editingEventId
        ? await supabase
            .from('household_calendar_events')
            .update(payload)
            .eq('id', editingEventId)
            .eq('created_by', userId)
        : await supabase
            .from('household_calendar_events')
            .insert({ ...payload, created_by: userId });

      if (result.error) throw result.error;

      setSelectedDate(eventDate);
      resetEventForm();
      await loadHub();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save the event.');
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(eventId: string) {
    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('household_calendar_events')
        .delete()
        .eq('id', eventId)
        .eq('created_by', userId);

      if (error) throw error;
      if (editingEventId === eventId) resetEventForm();
      await loadHub();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not delete the event.');
    } finally {
      setSaving(false);
    }
  }

  async function postAnnouncement() {
    if (!announcementTitle.trim() || !announcementBody.trim()) {
      setMessage('Add both a title and a message for your announcement.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('household_announcements')
        .insert({
          household_id: householdId,
          title: announcementTitle.trim(),
          body: announcementBody.trim(),
          created_by: userId,
        });

      if (error) throw error;

      setAnnouncementTitle('');
      setAnnouncementBody('');
      await loadHub();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not post the announcement.');
    } finally {
      setSaving(false);
    }
  }

  async function togglePin(item: Announcement) {
    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('household_announcements')
        .update({ is_pinned: !item.is_pinned })
        .eq('id', item.id);

      if (error) throw error;
      await loadHub();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not update the announcement.');
    } finally {
      setSaving(false);
    }
  }

  async function deleteAnnouncement(item: Announcement) {
    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('household_announcements')
        .delete()
        .eq('id', item.id);

      if (error) throw error;
      await loadHub();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not delete the announcement.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleAcknowledgement(item: Announcement) {
    setSaving(true);
    setMessage('');

    try {
      const hasAcknowledged = acknowledged.includes(item.id);

      const result = hasAcknowledged
        ? await supabase
            .from('household_announcement_acknowledgements')
            .delete()
            .eq('announcement_id', item.id)
            .eq('user_id', userId)
        : await supabase
            .from('household_announcement_acknowledgements')
            .insert({
              announcement_id: item.id,
              user_id: userId,
            });

      if (result.error) throw result.error;
      await loadHub();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not update acknowledgement.');
    } finally {
      setSaving(false);
    }
  }

  function toggleComments(announcementId: string) {
    setExpandedComments((current) =>
      current.includes(announcementId)
        ? current.filter((id) => id !== announcementId)
        : [...current, announcementId]
    );
  }

  async function postComment(item: Announcement) {
    const body = (commentDrafts[item.id] || '').trim();
    if (!body) return;

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('household_announcement_comments')
        .insert({
          announcement_id: item.id,
          user_id: userId,
          body,
        });

      if (error) throw error;

      setCommentDrafts((current) => ({ ...current, [item.id]: '' }));
      setExpandedComments((current) =>
        current.includes(item.id) ? current : [...current, item.id]
      );
      await loadHub();
    } catch (error) {
      setMessage(
        error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : 'Could not post your comment.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveComment(comment: AnnouncementComment) {
    const body = editingCommentBody.trim();
    if (!body) {
      setMessage('A comment cannot be empty.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('household_announcement_comments')
        .update({ body })
        .eq('id', comment.id);

      if (error) throw error;

      setEditingCommentId(null);
      setEditingCommentBody('');
      await loadHub();
    } catch (error) {
      setMessage(
        error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : 'Could not update your comment.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteComment(comment: AnnouncementComment) {
    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('household_announcement_comments')
        .delete()
        .eq('id', comment.id);

      if (error) throw error;
      if (editingCommentId === comment.id) {
        setEditingCommentId(null);
        setEditingCommentBody('');
      }
      await loadHub();
    } catch (error) {
      setMessage(
        error && typeof error === 'object' && 'message' in error
          ? String(error.message)
          : 'Could not delete the comment.'
      );
    } finally {
      setSaving(false);
    }
  }

  const panelStyle = {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 18,
    padding: 17,
    marginBottom: 16,
  } as const;

  const headingStyle = {
    color: DARK,
    fontSize: 17,
    fontWeight: '900' as const,
  };

  return (
    <View>
      <View style={panelStyle}>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 5,
        }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: BLUE, fontSize: 10, fontWeight: '900', letterSpacing: 1.3 }}>
              THE HOUSEHOLD HUB
            </Text>
            <Text style={[headingStyle, { marginTop: 4 }]}>This week</Text>
            <Text style={{ color: MUTED, fontSize: 12, marginTop: 3 }}>
              Plans, appointments, and things happening at home
            </Text>
          </View>
          <Text style={{ color: BLUE, fontSize: 21 }}>▦</Text>
        </View>

        <View style={{
          flexDirection: 'row',
          gap: 5,
          marginTop: 15,
        }}>
          {week.map((date) => {
            const active = selectedDate === date;
            const count = events.filter((event) => event.event_date === date).length;
            const isToday = date === today;

            return (
              <Pressable
                key={date}
                onPress={() => {
                  setSelectedDate(date);
                  setEventDate(date);
                  setEditingEventId(null);
                  setEventTitle('');
                  setEventDescription('');
                  setEventTime('');
                }}
                style={{
                  flex: 1,
                  minWidth: 0,
                  alignItems: 'center',
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: active ? BLUE : isToday ? PALE : '#F8FAFC',
                  borderWidth: 1,
                  borderColor: active ? BLUE : BORDER,
                }}
              >
                <Text style={{
                  color: active ? '#DBEAFE' : MUTED,
                  fontSize: 10,
                  fontWeight: '800',
                }}>
                  {dayName(date)}
                </Text>
                <Text style={{
                  color: active ? '#FFFFFF' : DARK,
                  fontSize: 16,
                  fontWeight: '900',
                  marginTop: 4,
                }}>
                  {new Date(`${date}T12:00:00`).getDate()}
                </Text>
                <View style={{
                  width: 5,
                  height: 5,
                  borderRadius: 3,
                  marginTop: 5,
                  backgroundColor: count > 0 ? (active ? '#FFFFFF' : BLUE) : 'transparent',
                }} />
              </Pressable>
            );
          })}
        </View>

        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 18,
          marginBottom: 8,
        }}>
          <View>
            <Text style={{ color: DARK, fontSize: 14, fontWeight: '900' }}>
              {selectedDate === today ? 'Today' : dayName(selectedDate)}
              {' · '}{dateLabel(selectedDate)}
            </Text>
            <Text style={{ color: MUTED, fontSize: 11, marginTop: 3 }}>
              {selectedEvents.length} {selectedEvents.length === 1 ? 'event' : 'events'}
            </Text>
          </View>
        </View>

        {loading ? (
          <ActivityIndicator color={BLUE} style={{ padding: 18 }} />
        ) : selectedEvents.length === 0 ? (
          <View style={{
            backgroundColor: '#F8FAFC',
            borderRadius: 12,
            padding: 15,
            marginTop: 6,
          }}>
            <Text style={{ color: MUTED, fontSize: 12 }}>
              Nothing planned for this day yet. Add something for everyone to see.
            </Text>
          </View>
        ) : (
          selectedEvents.map((event) => {
            const ownEvent = event.created_by === userId;
            return (
              <View key={event.id} style={{
                borderLeftWidth: 3,
                borderLeftColor: BLUE,
                backgroundColor: '#F8FAFC',
                borderRadius: 10,
                padding: 12,
                marginTop: 7,
              }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: DARK, fontSize: 13, fontWeight: '900' }}>
                      {event.title}
                    </Text>
                    {event.event_time ? (
                      <Text style={{ color: BLUE, fontSize: 11, fontWeight: '800', marginTop: 4 }}>
                        {event.event_time}
                      </Text>
                    ) : null}
                  </View>
                  {ownEvent ? (
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Pressable onPress={() => beginEdit(event)}>
                        <Text style={{ color: BLUE, fontSize: 11, fontWeight: '800' }}>Edit</Text>
                      </Pressable>
                      <Pressable onPress={() => void deleteEvent(event.id)} disabled={saving}>
                        <Text style={{ color: '#B42318', fontSize: 11, fontWeight: '800' }}>Delete</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
                {event.description ? (
                  <Text style={{ color: MUTED, fontSize: 12, marginTop: 7 }}>
                    {event.description}
                  </Text>
                ) : null}
                <Text style={{ color: '#94A3B8', fontSize: 10, marginTop: 8 }}>
                  Added by {profiles[event.created_by] || 'Household member'}
                </Text>
              </View>
            );
          })
        )}

        <View style={{
          borderTopWidth: 1,
          borderTopColor: BORDER,
          marginTop: 15,
          paddingTop: 14,
        }}>
          <Text style={{ color: DARK, fontSize: 13, fontWeight: '900' }}>
            {editingEventId ? 'Edit event' : 'Add to the calendar'}
          </Text>
          <Field value={eventTitle} onChangeText={setEventTitle} placeholder="Event title" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Field value={eventDate} onChangeText={setEventDate} placeholder="Date: YYYY-MM-DD" />
            </View>
            <View style={{ flex: 1 }}>
              <Field value={eventTime} onChangeText={setEventTime} placeholder="Time (optional)" />
            </View>
          </View>
          <Field
            value={eventDescription}
            onChangeText={setEventDescription}
            placeholder="Details (optional)"
            multiline
          />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 11 }}>
            <View style={{ flex: 1 }}>
              <Action
                label={saving ? 'Saving…' : editingEventId ? 'Save changes' : 'Add event'}
                onPress={() => void saveEvent()}
                disabled={saving}
              />
            </View>
            {editingEventId ? (
              <Action label="Cancel" secondary onPress={resetEventForm} />
            ) : null}
          </View>
        </View>
      </View>

      <View
        style={panelStyle}
        onLayout={(event) => onAnnouncementBoardLayout?.(event.nativeEvent.layout.y)}
      >
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: BLUE, fontSize: 10, fontWeight: '900', letterSpacing: 1.3 }}>
              KEEP EVERYONE IN THE LOOP
            </Text>
            <Text style={[headingStyle, { marginTop: 4 }]}>Household board</Text>
            <Text style={{ color: MUTED, fontSize: 12, marginTop: 3 }}>
              Notes, reminders, and announcements for everyone
            </Text>
          </View>
          <Text style={{ color: BLUE, fontSize: 22 }}>▤</Text>
        </View>

        <View style={{
          backgroundColor: PALE,
          borderRadius: 13,
          padding: 13,
          marginTop: 15,
        }}>
          <Text style={{ color: DARK, fontSize: 13, fontWeight: '900' }}>
            Post an announcement
          </Text>
          <Field
            value={announcementTitle}
            onChangeText={setAnnouncementTitle}
            placeholder="Announcement title"
          />
          <Field
            value={announcementBody}
            onChangeText={setAnnouncementBody}
            placeholder="What's happening? What does everyone need to know?"
            multiline
          />
          <View style={{ alignItems: 'flex-end', marginTop: 10 }}>
            <Action
              label={saving ? 'Posting…' : 'Post to household'}
              onPress={() => void postAnnouncement()}
              disabled={saving}
            />
          </View>
        </View>

        {loading ? (
          <ActivityIndicator color={BLUE} style={{ padding: 18 }} />
        ) : announcements.length === 0 ? (
          <Text style={{
            color: MUTED,
            fontSize: 12,
            backgroundColor: '#F8FAFC',
            borderRadius: 12,
            padding: 15,
            marginTop: 12,
          }}>
            No announcements yet. Your household's first update can go here.
          </Text>
        ) : (
          <View style={{ marginTop: 10 }}>
            {announcements.map((item) => {
              const ownPost = item.created_by === userId;
              const hasAcknowledged = acknowledged.includes(item.id);

              return (
                <View key={item.id} style={{
                  borderWidth: 1,
                  borderColor: item.is_pinned ? '#BFDBFE' : BORDER,
                  backgroundColor: item.is_pinned ? '#F3F8FF' : '#FFFFFF',
                  borderRadius: 13,
                  padding: 13,
                  marginTop: 8,
                }}>
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}>
                    <View style={{ flex: 1 }}>
                      {item.is_pinned ? (
                        <Text style={{
                          color: BLUE,
                          fontSize: 9,
                          fontWeight: '900',
                          letterSpacing: 1,
                          marginBottom: 5,
                        }}>
                          📌 PINNED ANNOUNCEMENT
                        </Text>
                      ) : null}
                      <Text style={{ color: DARK, fontSize: 14, fontWeight: '900' }}>
                        {item.title}
                      </Text>
                    </View>
                    {(ownPost || isAdmin) ? (
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Pressable onPress={() => void togglePin(item)} disabled={saving}>
                          <Text style={{ color: BLUE, fontSize: 11, fontWeight: '800' }}>
                            {item.is_pinned ? 'Unpin' : 'Pin'}
                          </Text>
                        </Pressable>
                        <Pressable onPress={() => void deleteAnnouncement(item)} disabled={saving}>
                          <Text style={{ color: '#B42318', fontSize: 11, fontWeight: '800' }}>
                            Delete
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </View>

                  <Text style={{
                    color: '#475569',
                    fontSize: 12,
                    lineHeight: 19,
                    marginTop: 8,
                  }}>
                    {item.body}
                  </Text>

                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginTop: 12,
                    paddingTop: 10,
                    borderTopWidth: 1,
                    borderTopColor: BORDER,
                  }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: MUTED, fontSize: 10, fontWeight: '700' }}>
                        {profiles[item.created_by] || 'Household member'}
                      </Text>
                      <Text style={{ color: '#94A3B8', fontSize: 10, marginTop: 3 }}>
                        {new Date(item.created_at).toLocaleDateString()}
                      </Text>
                    </View>
                    <Action
                      label={hasAcknowledged ? '✓ Seen' : 'Acknowledge'}
                      secondary={hasAcknowledged}
                      onPress={() => void toggleAcknowledgement(item)}
                      disabled={saving}
                    />
                  </View>

                  {(() => {
                    const itemComments = comments.filter(
                      (comment) => comment.announcement_id === item.id
                    );
                    const isExpanded = expandedComments.includes(item.id);

                    return (
                      <View style={{
                        marginTop: 10,
                        paddingTop: 9,
                        borderTopWidth: 1,
                        borderTopColor: BORDER,
                      }}>
                        <Pressable
                          onPress={() => toggleComments(item.id)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            paddingVertical: 5,
                          }}
                        >
                          <Text style={{
                            color: BLUE,
                            fontSize: 12,
                            fontWeight: '900',
                          }}>
                            {isExpanded ? 'Hide comments' : 'Comments'} ({itemComments.length})
                          </Text>
                          <Text style={{ color: BLUE, fontSize: 12, fontWeight: '900' }}>
                            {isExpanded ? '−' : '+'}
                          </Text>
                        </Pressable>

                        {isExpanded ? (
                          <View style={{ marginTop: 7 }}>
                            {itemComments.length === 0 ? (
                              <Text style={{
                                color: MUTED,
                                fontSize: 11,
                                paddingVertical: 7,
                              }}>
                                No comments yet. Start the conversation.
                              </Text>
                            ) : (
                              itemComments.map((comment) => {
                                const ownComment = comment.user_id === userId;
                                const canManage = ownComment || isAdmin;
                                const isEditing = editingCommentId === comment.id;

                                return (
                                  <View key={comment.id} style={{
                                    backgroundColor: '#F8FAFC',
                                    borderRadius: 10,
                                    padding: 10,
                                    marginTop: 7,
                                  }}>
                                    <View style={{
                                      flexDirection: 'row',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      gap: 8,
                                    }}>
                                      <Text style={{
                                        color: DARK,
                                        fontSize: 11,
                                        fontWeight: '900',
                                        flex: 1,
                                      }}>
                                        {profiles[comment.user_id] || 'Household member'}
                                      </Text>
                                      <Text style={{ color: '#94A3B8', fontSize: 9 }}>
                                        {new Date(comment.created_at).toLocaleString()}
                                      </Text>
                                    </View>

                                    {isEditing ? (
                                      <View>
                                        <Field
                                          value={editingCommentBody}
                                          onChangeText={setEditingCommentBody}
                                          placeholder="Edit your comment"
                                          multiline
                                        />
                                        <View style={{
                                          flexDirection: 'row',
                                          justifyContent: 'flex-end',
                                          gap: 12,
                                          marginTop: 7,
                                        }}>
                                          <Pressable
                                            onPress={() => {
                                              setEditingCommentId(null);
                                              setEditingCommentBody('');
                                            }}
                                            disabled={saving}
                                          >
                                            <Text style={{ color: MUTED, fontSize: 11, fontWeight: '800' }}>
                                              Cancel
                                            </Text>
                                          </Pressable>
                                          <Pressable
                                            onPress={() => void saveComment(comment)}
                                            disabled={saving}
                                          >
                                            <Text style={{ color: BLUE, fontSize: 11, fontWeight: '900' }}>
                                              Save edit
                                            </Text>
                                          </Pressable>
                                        </View>
                                      </View>
                                    ) : (
                                      <Text style={{
                                        color: '#475569',
                                        fontSize: 12,
                                        lineHeight: 18,
                                        marginTop: 5,
                                      }}>
                                        {comment.body}
                                      </Text>
                                    )}

                                    {canManage && !isEditing ? (
                                      <View style={{
                                        flexDirection: 'row',
                                        justifyContent: 'flex-end',
                                        gap: 14,
                                        marginTop: 7,
                                      }}>
                                        <Pressable
                                          onPress={() => {
                                            setEditingCommentId(comment.id);
                                            setEditingCommentBody(comment.body);
                                          }}
                                          disabled={saving}
                                        >
                                          <Text style={{ color: BLUE, fontSize: 10, fontWeight: '800' }}>
                                            Edit
                                          </Text>
                                        </Pressable>
                                        <Pressable
                                          onPress={() => void deleteComment(comment)}
                                          disabled={saving}
                                        >
                                          <Text style={{ color: '#B42318', fontSize: 10, fontWeight: '800' }}>
                                            Delete
                                          </Text>
                                        </Pressable>
                                      </View>
                                    ) : null}
                                  </View>
                                );
                              })
                            )}

                            <Field
                              value={commentDrafts[item.id] || ''}
                              onChangeText={(value) =>
                                setCommentDrafts((current) => ({
                                  ...current,
                                  [item.id]: value,
                                }))
                              }
                              placeholder="Write a comment..."
                              multiline
                            />
                            <View style={{ alignItems: 'flex-end', marginTop: 7 }}>
                              <Action
                                label={saving ? 'Sending…' : 'Add comment'}
                                onPress={() => void postComment(item)}
                                disabled={saving || !(commentDrafts[item.id] || '').trim()}
                              />
                            </View>
                          </View>
                        ) : null}
                      </View>
                    );
                  })()}
                </View>
              );
            })}
          </View>
        )}
      </View>

      {message ? (
        <View style={{
          backgroundColor: '#FFF7ED',
          borderWidth: 1,
          borderColor: '#FED7AA',
          borderRadius: 11,
          padding: 12,
          marginBottom: 14,
        }}>
          <Text style={{ color: '#9A3412', fontSize: 12 }}>{message}</Text>
        </View>
      ) : null}

      <Pressable
        onPress={() => void loadHub()}
        style={{ alignSelf: 'center', padding: 10, marginBottom: 10 }}
      >
        <Text style={{ color: BLUE, fontSize: 11, fontWeight: '800' }}>
          ↻ Refresh household hub
        </Text>
      </Pressable>
    </View>
  );
}
