import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';

type MemberProfile = {
  user_id: string;
  role: string;
  display_name: string;
  avatar_url: string | null;
  avatar_path: string | null;
};

type Props = {
  householdId: string;
  userId: string;
};

const BLUE = '#2563EB';
const PALE_BLUE = '#F3F8FF';
const BORDER_BLUE = '#DBEAFE';

export default function HouseholdProfiles({ householdId, userId }: Props) {
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [selectedMember, setSelectedMember] = useState<MemberProfile | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  async function loadMembers() {
    setLoading(true);
    setMessage('');

    try {
      // Ensure the signed-in user has a profile.
      const { error: profileError } = await supabase
        .from('household_profiles')
        .upsert(
          { user_id: userId },
          { onConflict: 'user_id', ignoreDuplicates: true }
        );

      if (profileError) throw profileError;

      const { data: membershipData, error: membershipError } = await supabase
        .from('household_members')
        .select('user_id, role')
        .eq('household_id', householdId)
        .eq('status', 'active')
        .order('joined_at', { ascending: true });

      if (membershipError) throw membershipError;

      const activeMembers = membershipData ?? [];
      const userIds = activeMembers.map((member) => member.user_id);

      if (userIds.length === 0) {
        setMembers([]);
        return;
      }

      const { data: profileData, error: profilesError } = await supabase
        .from('household_profiles')
        .select('user_id, display_name, avatar_path')
        .in('user_id', userIds);

      if (profilesError) throw profilesError;

      const profiles = profileData ?? [];

      const loadedMembers = await Promise.all(
        activeMembers.map(async (member) => {
          const profile = profiles.find(
            (item) => item.user_id === member.user_id
          );

          let avatarUrl: string | null = null;

          if (profile?.avatar_path) {
            const { data: signedImage } = await supabase.storage
              .from('profile-photos')
              .createSignedUrl(profile.avatar_path, 3600);

            avatarUrl = signedImage?.signedUrl ?? null;
          }

          return {
            user_id: member.user_id,
            role: member.role,
            display_name: profile?.display_name ?? 'Household member',
            avatar_path: profile?.avatar_path ?? null,
            avatar_url: avatarUrl,
          };
        })
      );

      setMembers(loadedMembers);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Could not load household profiles.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMembers();
  }, [householdId, userId]);

  function openProfile(member: MemberProfile) {
    setSelectedMember(member);
    setDisplayName(member.display_name);
    setMessage('');
  }

  async function saveDisplayName() {
    if (!selectedMember || selectedMember.user_id !== userId) return;

    const cleanedName = displayName.trim();

    if (!cleanedName || cleanedName.length > 60) {
      setMessage('Enter a name between 1 and 60 characters.');
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('household_profiles')
        .upsert(
          {
            user_id: userId,
            display_name: cleanedName,
          },
          { onConflict: 'user_id' }
        );

      if (error) throw error;

      await loadMembers();
      setSelectedMember((current) =>
        current ? { ...current, display_name: cleanedName } : current
      );
      setMessage('Your display name has been saved.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not save your name.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function choosePhoto() {
    if (!selectedMember || selectedMember.user_id !== userId) return;

    setMessage('');

    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        setMessage('Please allow photo-library access to choose a picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];

      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
        setMessage('Please choose a photo smaller than 5 MB.');
        return;
      }

      const response = await fetch(asset.uri);
      const fileData = await response.arrayBuffer();
      const contentType = asset.mimeType ?? 'image/jpeg';

      if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
        setMessage('Please choose a JPG, PNG, or WebP image.');
        return;
      }

      setSaving(true);

      const avatarPath = `${userId}/avatar`;

      const { error: uploadError } = await supabase.storage
        .from('profile-photos')
        .upload(avatarPath, fileData, {
          contentType,
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { error: profileError } = await supabase
        .from('household_profiles')
        .upsert(
          {
            user_id: userId,
            avatar_path: avatarPath,
          },
          { onConflict: 'user_id' }
        );

      if (profileError) throw profileError;

      await loadMembers();

      const updatedMember = members.find(
        (member) => member.user_id === userId
      );

      setSelectedMember((current) =>
        current
          ? { ...current, avatar_path: avatarPath }
          : current
      );

      setMessage('Your profile photo has been updated.');

      // Refresh the selected profile with its new signed URL.
      const { data: signedImage } = await supabase.storage
        .from('profile-photos')
        .createSignedUrl(avatarPath, 3600);

      setSelectedMember((current) =>
        current
          ? { ...current, avatar_url: signedImage?.signedUrl ?? null }
          : current
      );

      void updatedMember;
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not upload your photo.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function removePhoto() {
    if (!selectedMember || selectedMember.user_id !== userId) return;
    if (!selectedMember.avatar_path) return;

    setSaving(true);
    setMessage('');

    try {
      const { error: removeError } = await supabase.storage
        .from('profile-photos')
        .remove([selectedMember.avatar_path]);

      if (removeError) throw removeError;

      const { error: profileError } = await supabase
        .from('household_profiles')
        .update({ avatar_path: null })
        .eq('user_id', userId);

      if (profileError) throw profileError;

      await loadMembers();

      setSelectedMember((current) =>
        current
          ? { ...current, avatar_path: null, avatar_url: null }
          : current
      );

      setMessage('Your profile photo has been removed.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not remove your photo.'
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeRole(member: MemberProfile) {
    if (member.role === 'owner') return;

    const newRole = member.role === 'admin' ? 'member' : 'admin';

    setSaving(true);
    setMessage('');

    try {
      const { error } = await supabase.rpc('set_household_member_role', {
        p_household_id: householdId,
        p_user_id: member.user_id,
        p_new_role: newRole,
      });

      if (error) throw error;

      setMembers((current) =>
        current.map((item) =>
          item.user_id === member.user_id
            ? { ...item, role: newRole }
            : item
        )
      );

      setSelectedMember((current) =>
        current?.user_id === member.user_id
          ? { ...current, role: newRole }
          : current
      );

      setMessage('Member role updated successfully.');
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Could not update this member’s role.'
      );
    } finally {
      setSaving(false);
    }
  }

  function roleLabel(role: string) {
    if (role === 'owner') return 'Household owner';
    if (role === 'admin') return 'Administrator';
    return 'Member';
  }

  function initials(name: string) {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || '?';
  }

  return (
    <View
      style={{
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E7EBF2',
        borderRadius: 18,
        padding: 20,
        marginBottom: 16,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#17243D', fontSize: 17, fontWeight: '800' }}>
            Household members
          </Text>
          <Text style={{ color: '#718096', fontSize: 12, marginTop: 5 }}>
            Get to know everyone sharing this home.
          </Text>
        </View>

        <Pressable
          onPress={() => void loadMembers()}
          disabled={loading}
          style={{
            backgroundColor: PALE_BLUE,
            borderRadius: 10,
            paddingVertical: 9,
            paddingHorizontal: 12,
          }}
        >
          <Text style={{ color: BLUE, fontSize: 12, fontWeight: '700' }}>
            Refresh
          </Text>
        </Pressable>
      </View>

      {message ? (
        <Text
          accessibilityRole="alert"
          style={{ color: BLUE, fontSize: 12, marginTop: 12 }}
        >
          {message}
        </Text>
      ) : null}

      {loading ? (
        <ActivityIndicator color={BLUE} style={{ marginVertical: 24 }} />
      ) : members.length === 0 ? (
        <Text style={{ color: '#718096', fontSize: 12, marginTop: 18 }}>
          No active account members were found.
        </Text>
      ) : (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 12,
            marginTop: 20,
          }}
        >
          {members.map((member) => (
            <Pressable
              key={member.user_id}
              onPress={() => openProfile(member)}
              accessibilityRole="button"
              accessibilityLabel={`View ${member.display_name}'s profile`}
              style={{
                width: 112,
                minHeight: 142,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: PALE_BLUE,
                borderWidth: 1,
                borderColor: BORDER_BLUE,
                borderRadius: 16,
                padding: 12,
                gap: 9,
              }}
            >
              {member.avatar_url ? (
                <Image
                  source={{ uri: member.avatar_url }}
                  style={{ width: 66, height: 66, borderRadius: 33 }}
                />
              ) : (
                <View
                  style={{
                    width: 66,
                    height: 66,
                    borderRadius: 33,
                    backgroundColor: '#DBEAFE',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: BLUE, fontSize: 21, fontWeight: '800' }}>
                    {initials(member.display_name)}
                  </Text>
                </View>
              )}

              <Text
                numberOfLines={2}
                style={{
                  color: '#26344B',
                  fontSize: 12,
                  fontWeight: '800',
                  textAlign: 'center',
                }}
              >
                {member.display_name}
              </Text>

              <Text
                style={{
                  color: '#64748B',
                  fontSize: 10,
                  textAlign: 'center',
                }}
              >
                {roleLabel(member.role)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Modal
        visible={selectedMember !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedMember(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.48)',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              padding: 22,
              maxWidth: 440,
              width: '100%',
              alignSelf: 'center',
              maxHeight: '90%',
            }}
          >
            <ScrollView keyboardShouldPersistTaps="handled">
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#17243D', fontSize: 18, fontWeight: '800' }}>
                  Member profile
                </Text>
                <Pressable
                  onPress={() => setSelectedMember(null)}
                  style={{ padding: 8 }}
                >
                  <Text style={{ color: BLUE, fontSize: 13, fontWeight: '700' }}>
                    Close
                  </Text>
                </Pressable>
              </View>

              {selectedMember ? (
                <>
                  <View style={{ alignItems: 'center', marginVertical: 22 }}>
                    {selectedMember.avatar_url ? (
                      <Image
                        source={{ uri: selectedMember.avatar_url }}
                        style={{ width: 112, height: 112, borderRadius: 56 }}
                      />
                    ) : (
                      <View
                        style={{
                          width: 112,
                          height: 112,
                          borderRadius: 56,
                          backgroundColor: '#DBEAFE',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={{ color: BLUE, fontSize: 34, fontWeight: '800' }}
                        >
                          {initials(selectedMember.display_name)}
                        </Text>
                      </View>
                    )}

                    <Text
                      style={{
                        color: '#17243D',
                        fontSize: 19,
                        fontWeight: '800',
                        marginTop: 12,
                      }}
                    >
                      {selectedMember.display_name}
                    </Text>

                    <Text style={{ color: '#64748B', fontSize: 12, marginTop: 5 }}>
                      {roleLabel(selectedMember.role)}
                    </Text>
                  </View>

                  {selectedMember.user_id === userId ? (
                    <>
                      <Text style={{ color: '#475569', fontSize: 12, fontWeight: '700' }}>
                        Your display name
                      </Text>
                      <TextInput
                        value={displayName}
                        onChangeText={setDisplayName}
                        maxLength={60}
                        placeholder="Enter your name"
                        placeholderTextColor="#94A3B8"
                        autoCapitalize="words"
                        style={{
                          borderWidth: 1,
                          borderColor: '#CBD5E1',
                          borderRadius: 11,
                          padding: 13,
                          marginTop: 7,
                          color: '#17243D',
                        }}
                      />

                      <Pressable
                        onPress={() => void saveDisplayName()}
                        disabled={saving}
                        style={{
                          backgroundColor: BLUE,
                          borderRadius: 11,
                          padding: 13,
                          alignItems: 'center',
                          marginTop: 10,
                          opacity: saving ? 0.6 : 1,
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>
                          Save display name
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => void choosePhoto()}
                        disabled={saving}
                        style={{
                          backgroundColor: PALE_BLUE,
                          borderWidth: 1,
                          borderColor: BORDER_BLUE,
                          borderRadius: 11,
                          padding: 13,
                          alignItems: 'center',
                          marginTop: 10,
                        }}
                      >
                        <Text style={{ color: BLUE, fontWeight: '800' }}>
                          {selectedMember.avatar_path ? 'Change profile photo' : 'Add profile photo'}
                        </Text>
                      </Pressable>

                      {selectedMember.avatar_path ? (
                        <Pressable
                          onPress={() => void removePhoto()}
                          disabled={saving}
                          style={{ padding: 12, alignItems: 'center' }}
                        >
                          <Text style={{ color: '#B42318', fontSize: 12, fontWeight: '700' }}>
                            Remove photo
                          </Text>
                        </Pressable>
                      ) : null}
                    </>
                  ) : null}

                  {selectedMember.role !== 'owner' && members.some(
                    (member) => member.user_id === userId && member.role === 'owner'
                  ) ? (
                    <Pressable
                      onPress={() => void changeRole(selectedMember)}
                      disabled={saving}
                      style={{
                        backgroundColor: PALE_BLUE,
                        borderWidth: 1,
                        borderColor: BORDER_BLUE,
                        borderRadius: 11,
                        padding: 13,
                        alignItems: 'center',
                        marginTop: 12,
                      }}
                    >
                      <Text style={{ color: BLUE, fontWeight: '800' }}>
                        {selectedMember.role === 'admin'
                          ? 'Change to member'
                          : 'Promote to administrator'}
                      </Text>
                    </Pressable>
                  ) : null}

                  {saving ? (
                    <ActivityIndicator color={BLUE} style={{ marginTop: 12 }} />
                  ) : null}
                </>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
