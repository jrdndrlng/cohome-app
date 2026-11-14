import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';

type Props = {
  householdId: string;
  userId: string;
  membershipRole: string | null;
};

type Member = {
  user_id: string;
  role: string;
  display_name: string;
};

type Repair = {
  id: string;
  household_id: string;
  title: string;
  description: string | null;
  priority: string;
  status: string;
  assigned_to: string | null;
  photo_path: string | null;
  created_by: string;
  created_at: string;
};

type RepairComment = {
  id: string;
  request_id: string;
  user_id: string;
  body: string;
  created_at: string;
};

type MaintenanceTask = {
  id: string;
  household_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  recurrence: string;
  assigned_to: string | null;
  is_completed: boolean;
  last_completed_at: string | null;
  created_by: string;
};

const BLUE = '#2563EB';
const PALE = '#F3F8FF';
const BORDER = '#DBEAFE';
const MUTED = '#64748B';
const DARK = '#172B4D';

const priorities = ['low', 'normal', 'high', 'urgent'];
const statuses = ['reported', 'in_progress', 'waiting', 'completed'];
const recurrences = ['none', 'weekly', 'monthly', 'quarterly', 'yearly'];

function nice(value: string) {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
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
        backgroundColor: '#FFFFFF',
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 11,
        color: DARK,
        fontSize: 13,
        minHeight: multiline ? 82 : 43,
        marginTop: 8,
      }}
    />
  );
}

function Button({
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
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 9,
        backgroundColor: secondary ? '#FFFFFF' : BLUE,
        borderWidth: secondary ? 1 : 0,
        borderColor: BORDER,
        opacity: disabled ? 0.5 : 1,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{
        color: secondary ? BLUE : '#FFFFFF',
        fontSize: 11,
        fontWeight: '800',
      }}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function MaintenanceScreen({
  householdId,
  userId,
  membershipRole,
}: Props) {
  const [members, setMembers] = useState<Member[]>([]);
  const [requests, setRequests] = useState<Repair[]>([]);
  const [comments, setComments] = useState<RepairComment[]>([]);
  const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('normal');
  const [assignedTo, setAssignedTo] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{
    uri: string;
    mimeType: string;
    fileName: string;
  } | null>(null);

  const [expanded, setExpanded] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskRecurrence, setTaskRecurrence] = useState('none');
  const [taskAssignee, setTaskAssignee] = useState<string | null>(null);

  const isAdmin = membershipRole === 'owner' || membershipRole === 'admin';

  const loadData = useCallback(async () => {
    if (!householdId) return;
    setLoading(true);
    setMessage('');

    try {
      const [memberResult, requestResult, taskResult] = await Promise.all([
        supabase
          .from('household_members')
          .select('user_id, role')
          .eq('household_id', householdId)
          .eq('status', 'active'),
        supabase
          .from('household_maintenance_requests')
          .select('*')
          .eq('household_id', householdId)
          .order('created_at', { ascending: false }),
        supabase
          .from('household_maintenance_tasks')
          .select('*')
          .eq('household_id', householdId)
          .order('due_date', { ascending: true }),
      ]);

      if (memberResult.error) throw memberResult.error;
      if (requestResult.error) throw requestResult.error;
      if (taskResult.error) throw taskResult.error;

      const loadedRequests = (requestResult.data ?? []) as Repair[];
      const loadedTasks = (taskResult.data ?? []) as MaintenanceTask[];
      const requestIds = loadedRequests.map((request) => request.id);

      let loadedComments: RepairComment[] = [];
      if (requestIds.length) {
        const { data, error } = await supabase
          .from('household_maintenance_comments')
          .select('*')
          .in('request_id', requestIds)
          .order('created_at', { ascending: true });
        if (error) throw error;
        loadedComments = (data ?? []) as RepairComment[];
      }

      const userIds = [...new Set([
        ...(memberResult.data ?? []).map((member) => member.user_id),
        ...loadedRequests.map((request) => request.created_by),
        ...loadedRequests.map((request) => request.assigned_to).filter(Boolean),
        ...loadedTasks.map((task) => task.assigned_to).filter(Boolean),
        ...loadedComments.map((comment) => comment.user_id),
      ])] as string[];

      let profileMap: Record<string, string> = {};
      if (userIds.length) {
        const { data, error } = await supabase
          .from('household_profiles')
          .select('user_id, display_name')
          .in('user_id', userIds);
        if (error) throw error;
        profileMap = Object.fromEntries(
          (data ?? []).map((profile) => [
            profile.user_id,
            profile.display_name?.trim() || 'Household member',
          ])
        );
      }

      setMembers((memberResult.data ?? []).map((member) => ({
        user_id: member.user_id,
        role: member.role,
        display_name: profileMap[member.user_id] || 'Household member',
      })));
      setRequests(loadedRequests);
      setTasks(loadedTasks);
      setComments(loadedComments);

      const urls: Record<string, string> = {};
      await Promise.all(loadedRequests.map(async (request) => {
        if (!request.photo_path) return;
        const { data } = await supabase.storage
          .from('maintenance-photos')
          .createSignedUrl(request.photo_path, 3600);
        if (data?.signedUrl) urls[request.id] = data.signedUrl;
      }));
      setPhotoUrls(urls);
    } catch (error) {
      console.error('Maintenance Center load error:', error);
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }, [householdId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function memberName(id: string | null) {
    if (!id) return 'Unassigned';
    return members.find((member) => member.user_id === id)?.display_name
      || 'Household member';
  }

  async function choosePhoto() {
    setMessage('');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setMessage('Please allow photo-library access to attach a repair photo.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];

      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
        setMessage('Please choose a photo smaller than 5 MB.');
        return;
      }

      const mimeType = asset.mimeType || 'image/jpeg';
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        setMessage('Please choose a JPG, PNG, or WebP photo.');
        return;
      }

      setPhoto({
        uri: asset.uri,
        mimeType,
        fileName: asset.fileName || `repair-${Date.now()}`,
      });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not select photo.');
    }
  }

  async function createRequest() {
    if (!title.trim()) {
      setMessage('Add a title describing the repair or issue.');
      return;
    }

    setSaving(true);
    setMessage('');
    try {
      let photoPath: string | null = null;

      if (photo) {
        const response = await fetch(photo.uri);
        const fileData = await response.arrayBuffer();
        const extension = photo.mimeType.split('/')[1] || 'jpg';
        photoPath = `${householdId}/${userId}/${Date.now()}.${extension}`;

        const { error } = await supabase.storage
          .from('maintenance-photos')
          .upload(photoPath, fileData, {
            contentType: photo.mimeType,
            upsert: false,
          });
        if (error) throw error;
      }

      const { error } = await supabase
        .from('household_maintenance_requests')
        .insert({
          household_id: householdId,
          title: title.trim(),
          description: description.trim() || null,
          priority,
          assigned_to: assignedTo,
          photo_path: photoPath,
          created_by: userId,
        });

      if (error) {
        if (photoPath) {
          await supabase.storage.from('maintenance-photos').remove([photoPath]);
        }
        throw error;
      }

      setTitle('');
      setDescription('');
      setPriority('normal');
      setAssignedTo(null);
      setPhoto(null);
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  async function updateRequest(
    request: Repair,
    updates: Partial<Pick<Repair, 'status' | 'priority' | 'assigned_to'>>
  ) {
    setSaving(true);
    setMessage('');
    try {
      const { error } = await supabase
        .from('household_maintenance_requests')
        .update(updates)
        .eq('id', request.id);
      if (error) throw error;
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  async function deleteRequest(request: Repair) {
    setSaving(true);
    setMessage('');
    try {
      const { error } = await supabase
        .from('household_maintenance_requests')
        .delete()
        .eq('id', request.id);
      if (error) throw error;

      if (request.photo_path) {
        await supabase.storage
          .from('maintenance-photos')
          .remove([request.photo_path]);
      }
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  async function addComment(request: Repair) {
    const body = (drafts[request.id] || '').trim();
    if (!body) return;

    setSaving(true);
    setMessage('');
    try {
      const { error } = await supabase
        .from('household_maintenance_comments')
        .insert({
          request_id: request.id,
          user_id: userId,
          body,
        });
      if (error) throw error;
      setDrafts((current) => ({ ...current, [request.id]: '' }));
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  async function deleteComment(comment: RepairComment) {
    setSaving(true);
    setMessage('');
    try {
      const { error } = await supabase
        .from('household_maintenance_comments')
        .delete()
        .eq('id', comment.id);
      if (error) throw error;
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  function nextDueDate(date: string | null, recurrence: string) {
    const next = date ? new Date(`${date}T12:00:00`) : new Date();
    if (recurrence === 'weekly') next.setDate(next.getDate() + 7);
    else if (recurrence === 'monthly') next.setMonth(next.getMonth() + 1);
    else if (recurrence === 'quarterly') next.setMonth(next.getMonth() + 3);
    else if (recurrence === 'yearly') next.setFullYear(next.getFullYear() + 1);
    return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  }

  async function createTask() {
    if (!taskTitle.trim()) {
      setMessage('Give your maintenance checklist item a title.');
      return;
    }

    setSaving(true);
    setMessage('');
    try {
      const { error } = await supabase
        .from('household_maintenance_tasks')
        .insert({
          household_id: householdId,
          title: taskTitle.trim(),
          description: taskDescription.trim() || null,
          due_date: taskDueDate || null,
          recurrence: taskRecurrence,
          assigned_to: taskAssignee,
          created_by: userId,
        });
      if (error) throw error;

      setTaskTitle('');
      setTaskDescription('');
      setTaskDueDate('');
      setTaskRecurrence('none');
      setTaskAssignee(null);
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  async function completeTask(task: MaintenanceTask) {
    setSaving(true);
    setMessage('');
    try {
      const recurring = task.recurrence !== 'none';
      const { error } = await supabase
        .from('household_maintenance_tasks')
        .update({
          is_completed: recurring ? false : !task.is_completed,
          due_date: recurring && !task.is_completed
            ? nextDueDate(task.due_date, task.recurrence)
            : task.due_date,
          last_completed_at: !task.is_completed
            ? new Date().toISOString()
            : null,
        })
        .eq('id', task.id);
      if (error) throw error;
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  async function deleteTask(task: MaintenanceTask) {
    setSaving(true);
    setMessage('');
    try {
      const { error } = await supabase
        .from('household_maintenance_tasks')
        .delete()
        .eq('id', task.id);
      if (error) throw error;
      await loadData();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  const openCount = requests.filter((request) => request.status !== 'completed').length;
  const urgentCount = requests.filter((request) =>
    request.priority === 'urgent' && request.status !== 'completed'
  ).length;

  return (
    <View style={{ gap: 16, paddingBottom: 24 }}>
      <View style={{
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: BORDER,
        borderRadius: 18,
        padding: 18,
      }}>
        <Text style={{ color: BLUE, fontSize: 10, fontWeight: '900', letterSpacing: 1.2 }}>
          HOME CARE & UPKEEP
        </Text>
        <Text style={{ color: DARK, fontSize: 23, fontWeight: '900', marginTop: 5 }}>
          Maintenance Center
        </Text>
        <Text style={{ color: MUTED, fontSize: 12, lineHeight: 18, marginTop: 5 }}>
          Report repairs, keep track of progress, and stay ahead of routine home maintenance.
        </Text>

        <View style={{ flexDirection: 'row', gap: 9, marginTop: 16 }}>
          {[
            { label: 'Open requests', value: openCount },
            { label: 'Urgent', value: urgentCount },
            { label: 'Checklist', value: tasks.length },
          ].map((stat) => (
            <View key={stat.label} style={{
              flex: 1,
              backgroundColor: PALE,
              borderRadius: 11,
              padding: 11,
            }}>
              <Text style={{ color: DARK, fontSize: 21, fontWeight: '900' }}>
                {stat.value}
              </Text>
              <Text style={{ color: MUTED, fontSize: 9, fontWeight: '700', marginTop: 3 }}>
                {stat.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={{
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: BORDER,
        borderRadius: 16,
        padding: 16,
      }}>
        <Text style={{ color: DARK, fontSize: 17, fontWeight: '900' }}>
          Report a repair
        </Text>
        <Text style={{ color: MUTED, fontSize: 11, marginTop: 4 }}>
          Let everyone know what needs attention.
        </Text>

        <Field value={title} onChangeText={setTitle} placeholder="What needs fixing?" />
        <Field
          value={description}
          onChangeText={setDescription}
          placeholder="Describe the issue, location, or anything helpful..."
          multiline
        />

        <Text style={{ color: MUTED, fontSize: 10, fontWeight: '800', marginTop: 13 }}>
          PRIORITY
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 7 }}>
          {priorities.map((item) => (
            <Pressable
              key={item}
              onPress={() => setPriority(item)}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 8,
                borderRadius: 20,
                backgroundColor: priority === item ? BLUE : PALE,
                borderWidth: 1,
                borderColor: priority === item ? BLUE : BORDER,
              }}
            >
              <Text style={{
                color: priority === item ? '#FFFFFF' : DARK,
                fontSize: 10,
                fontWeight: '800',
              }}>{nice(item)}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={{ color: MUTED, fontSize: 10, fontWeight: '800', marginTop: 14 }}>
          ASSIGN TO
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 7 }}>
          <Pressable
            onPress={() => setAssignedTo(null)}
            style={{
              padding: 8,
              borderRadius: 9,
              backgroundColor: assignedTo === null ? BLUE : PALE,
            }}
          >
            <Text style={{ color: assignedTo === null ? '#FFFFFF' : DARK, fontSize: 10 }}>
              Unassigned
            </Text>
          </Pressable>
          {members.map((member) => (
            <Pressable
              key={member.user_id}
              onPress={() => setAssignedTo(member.user_id)}
              style={{
                padding: 8,
                borderRadius: 9,
                backgroundColor: assignedTo === member.user_id ? BLUE : PALE,
              }}
            >
              <Text style={{
                color: assignedTo === member.user_id ? '#FFFFFF' : DARK,
                fontSize: 10,
              }}>{member.display_name}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
          <Button label={photo ? 'Change photo' : 'Attach photo'} secondary onPress={() => void choosePhoto()} />
          <Text style={{ color: MUTED, fontSize: 10, flex: 1 }} numberOfLines={1}>
            {photo ? photo.fileName : 'Optional · JPG, PNG, or WebP · Max 5 MB'}
          </Text>
          {photo ? (
            <Pressable onPress={() => setPhoto(null)}>
              <Text style={{ color: '#DC2626', fontSize: 11, fontWeight: '800' }}>Remove</Text>
            </Pressable>
          ) : null}
        </View>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={{
            width: 100, height: 85, borderRadius: 10, marginTop: 10,
          }} />
        ) : null}

        <View style={{ marginTop: 15, alignSelf: 'flex-start' }}>
          <Button
            label={saving ? 'Saving...' : 'Submit repair request'}
            onPress={() => void createRequest()}
            disabled={saving || !title.trim()}
          />
        </View>
      </View>

      <View style={{
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: BORDER,
        borderRadius: 16,
        padding: 16,
      }}>
        <Text style={{ color: DARK, fontSize: 17, fontWeight: '900' }}>
          Repair requests
        </Text>
        <Text style={{ color: MUTED, fontSize: 11, marginTop: 4 }}>
          Follow each issue from the first report through completion.
        </Text>

        {loading ? (
          <ActivityIndicator color={BLUE} style={{ margin: 22 }} />
        ) : requests.length === 0 ? (
          <View style={{ backgroundColor: PALE, borderRadius: 12, padding: 17, marginTop: 13 }}>
            <Text style={{ color: DARK, fontSize: 13, fontWeight: '800' }}>
              Nothing needs fixing right now.
            </Text>
            <Text style={{ color: MUTED, fontSize: 11, marginTop: 5 }}>
              New repair requests will show up here.
            </Text>
          </View>
        ) : requests.map((request) => {
          const requestComments = comments.filter((comment) => comment.request_id === request.id);
          const isExpanded = expanded.includes(request.id);
          const canDelete = request.created_by === userId || isAdmin;

          return (
            <View key={request.id} style={{
              borderWidth: 1,
              borderColor: BORDER,
              borderRadius: 13,
              padding: 13,
              marginTop: 12,
              backgroundColor: '#FFFFFF',
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: DARK, fontSize: 14, fontWeight: '900' }}>
                    {request.title}
                  </Text>
                  <Text style={{ color: MUTED, fontSize: 10, marginTop: 4 }}>
                    Reported by {memberName(request.created_by)} · {new Date(request.created_at).toLocaleDateString()}
                  </Text>
                </View>
                <View style={{
                  backgroundColor: request.priority === 'urgent' ? '#FEE2E2'
                    : request.priority === 'high' ? '#FFEDD5' : PALE,
                  paddingHorizontal: 8,
                  paddingVertical: 5,
                  borderRadius: 20,
                }}>
                  <Text style={{
                    color: request.priority === 'urgent' ? '#B91C1C'
                      : request.priority === 'high' ? '#C2410C' : BLUE,
                    fontSize: 9,
                    fontWeight: '900',
                  }}>{nice(request.priority)}</Text>
                </View>
              </View>

              {request.description ? (
                <Text style={{ color: '#475569', fontSize: 12, lineHeight: 18, marginTop: 9 }}>
                  {request.description}
                </Text>
              ) : null}

              {photoUrls[request.id] ? (
                <Image
                  source={{ uri: photoUrls[request.id] }}
                  style={{ width: '100%', height: 165, borderRadius: 10, marginTop: 10 }}
                  resizeMode="cover"
                />
              ) : null}

              <View style={{ backgroundColor: PALE, padding: 10, borderRadius: 10, marginTop: 10 }}>
                <Text style={{ color: MUTED, fontSize: 9, fontWeight: '900' }}>
                  STATUS
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
                  {statuses.map((status) => (
                    <Pressable
                      key={status}
                      disabled={saving}
                      onPress={() => void updateRequest(request, { status })}
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 7,
                        borderRadius: 8,
                        backgroundColor: request.status === status ? BLUE : '#FFFFFF',
                        borderWidth: 1,
                        borderColor: request.status === status ? BLUE : BORDER,
                      }}
                    >
                      <Text style={{
                        color: request.status === status ? '#FFFFFF' : DARK,
                        fontSize: 9,
                        fontWeight: '800',
                      }}>{nice(status)}</Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={{ color: MUTED, fontSize: 9, fontWeight: '900', marginTop: 12 }}>
                  ASSIGNED TO · {memberName(request.assigned_to)}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
                  <Pressable
                    onPress={() => void updateRequest(request, { assigned_to: null })}
                    style={{ padding: 7, borderRadius: 8, backgroundColor: request.assigned_to === null ? '#DBEAFE' : '#FFFFFF' }}
                  >
                    <Text style={{ color: BLUE, fontSize: 9 }}>Unassigned</Text>
                  </Pressable>
                  {members.map((member) => (
                    <Pressable
                      key={member.user_id}
                      onPress={() => void updateRequest(request, { assigned_to: member.user_id })}
                      style={{
                        padding: 7,
                        borderRadius: 8,
                        backgroundColor: request.assigned_to === member.user_id ? '#DBEAFE' : '#FFFFFF',
                      }}
                    >
                      <Text style={{ color: BLUE, fontSize: 9 }}>{member.display_name}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 11 }}>
                <Pressable
                  onPress={() => setExpanded((current) =>
                    current.includes(request.id)
                      ? current.filter((id) => id !== request.id)
                      : [...current, request.id]
                  )}
                  style={{ paddingVertical: 7 }}
                >
                  <Text style={{ color: BLUE, fontSize: 11, fontWeight: '900' }}>
                    {isExpanded ? 'Hide updates' : `Comments & updates (${requestComments.length})`}
                  </Text>
                </Pressable>
                <View style={{ flex: 1 }} />
                {canDelete ? (
                  <Pressable onPress={() => void deleteRequest(request)} disabled={saving}>
                    <Text style={{ color: '#DC2626', fontSize: 10, fontWeight: '800' }}>
                      Delete request
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {isExpanded ? (
                <View style={{ backgroundColor: PALE, borderRadius: 10, padding: 10, marginTop: 5 }}>
                  {requestComments.length === 0 ? (
                    <Text style={{ color: MUTED, fontSize: 11 }}>No updates yet. Start the conversation.</Text>
                  ) : requestComments.map((comment) => (
                    <View key={comment.id} style={{
                      paddingVertical: 8,
                      borderBottomWidth: 1,
                      borderBottomColor: BORDER,
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={{ color: DARK, fontSize: 10, fontWeight: '900', flex: 1 }}>
                          {memberName(comment.user_id)}
                        </Text>
                        <Text style={{ color: MUTED, fontSize: 9 }}>
                          {new Date(comment.created_at).toLocaleString()}
                        </Text>
                      </View>
                      <Text style={{ color: '#475569', fontSize: 11, lineHeight: 17, marginTop: 4 }}>
                        {comment.body}
                      </Text>
                      {(comment.user_id === userId || isAdmin) ? (
                        <Pressable onPress={() => void deleteComment(comment)} style={{ alignSelf: 'flex-start', marginTop: 5 }}>
                          <Text style={{ color: '#DC2626', fontSize: 9, fontWeight: '800' }}>Delete comment</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ))}
                  <Field
                    value={drafts[request.id] || ''}
                    onChangeText={(value) => setDrafts((current) => ({
                      ...current,
                      [request.id]: value,
                    }))}
                    placeholder="Add an update or comment..."
                    multiline
                  />
                  <View style={{ alignSelf: 'flex-start', marginTop: 8 }}>
                    <Button
                      label="Post update"
                      onPress={() => void addComment(request)}
                      disabled={saving || !(drafts[request.id] || '').trim()}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      <View style={{
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: BORDER,
        borderRadius: 16,
        padding: 16,
      }}>
        <Text style={{ color: DARK, fontSize: 17, fontWeight: '900' }}>
          Home maintenance checklist
        </Text>
        <Text style={{ color: MUTED, fontSize: 11, marginTop: 4 }}>
          Keep up with recurring tasks and routine upkeep.
        </Text>

        <Field value={taskTitle} onChangeText={setTaskTitle} placeholder="Add a maintenance task..." />
        <Field value={taskDescription} onChangeText={setTaskDescription} placeholder="Optional notes..." />
        <Field value={taskDueDate} onChangeText={setTaskDueDate} placeholder="Due date · YYYY-MM-DD (optional)" />

        <Text style={{ color: MUTED, fontSize: 10, fontWeight: '800', marginTop: 12 }}>
          REPEAT
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
          {recurrences.map((item) => (
            <Pressable
              key={item}
              onPress={() => setTaskRecurrence(item)}
              style={{
                padding: 8,
                borderRadius: 9,
                backgroundColor: taskRecurrence === item ? BLUE : PALE,
              }}
            >
              <Text style={{
                color: taskRecurrence === item ? '#FFFFFF' : DARK,
                fontSize: 10,
                fontWeight: '800',
              }}>{item === 'none' ? 'One-time' : nice(item)}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={{ color: MUTED, fontSize: 10, fontWeight: '800', marginTop: 12 }}>
          ASSIGN TO
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 }}>
          <Pressable onPress={() => setTaskAssignee(null)} style={{
            padding: 8, borderRadius: 8, backgroundColor: taskAssignee === null ? BLUE : PALE,
          }}>
            <Text style={{ color: taskAssignee === null ? '#FFFFFF' : DARK, fontSize: 10 }}>Unassigned</Text>
          </Pressable>
          {members.map((member) => (
            <Pressable key={member.user_id} onPress={() => setTaskAssignee(member.user_id)} style={{
              padding: 8, borderRadius: 8, backgroundColor: taskAssignee === member.user_id ? BLUE : PALE,
            }}>
              <Text style={{ color: taskAssignee === member.user_id ? '#FFFFFF' : DARK, fontSize: 10 }}>
                {member.display_name}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={{ alignSelf: 'flex-start', marginTop: 13 }}>
          <Button
            label="Add checklist item"
            onPress={() => void createTask()}
            disabled={saving || !taskTitle.trim()}
          />
        </View>

        {tasks.length === 0 ? (
          <View style={{ backgroundColor: PALE, padding: 13, borderRadius: 10, marginTop: 13 }}>
            <Text style={{ color: MUTED, fontSize: 11 }}>
              Your maintenance checklist is empty. Add routine tasks such as changing filters, testing alarms, or cleaning gutters.
            </Text>
          </View>
        ) : tasks.map((task) => (
          <View key={task.id} style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: BORDER,
          }}>
            <Pressable
              onPress={() => void completeTask(task)}
              disabled={saving}
              style={{
                width: 23,
                height: 23,
                borderRadius: 7,
                borderWidth: 1.5,
                borderColor: task.is_completed ? BLUE : '#94A3B8',
                backgroundColor: task.is_completed ? BLUE : '#FFFFFF',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {task.is_completed ? <Text style={{ color: '#FFFFFF', fontSize: 13 }}>✓</Text> : null}
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={{
                color: task.is_completed ? MUTED : DARK,
                fontSize: 12,
                fontWeight: '800',
                textDecorationLine: task.is_completed ? 'line-through' : 'none',
              }}>{task.title}</Text>
              <Text style={{ color: MUTED, fontSize: 9, marginTop: 3 }}>
                {task.due_date ? `Due ${task.due_date}` : 'No due date'} · {task.recurrence === 'none' ? 'One-time' : nice(task.recurrence)} · {memberName(task.assigned_to)}
              </Text>
              {task.last_completed_at ? (
                <Text style={{ color: BLUE, fontSize: 9, marginTop: 3 }}>
                  Last completed {new Date(task.last_completed_at).toLocaleDateString()}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={() => void deleteTask(task)} disabled={saving}>
              <Text style={{ color: '#DC2626', fontSize: 10, fontWeight: '800' }}>Delete</Text>
            </Pressable>
          </View>
        ))}
      </View>

      {message ? (
        <View style={{
          backgroundColor: '#FFF7ED',
          borderColor: '#FED7AA',
          borderWidth: 1,
          borderRadius: 11,
          padding: 12,
        }}>
          <Text style={{ color: '#9A3412', fontSize: 11 }}>{message}</Text>
        </View>
      ) : null}

      <Pressable onPress={() => void loadData()} style={{ alignSelf: 'center', padding: 10 }}>
        <Text style={{ color: BLUE, fontSize: 11, fontWeight: '800' }}>↻ Refresh maintenance</Text>
      </Pressable>
    </View>
  );
}
