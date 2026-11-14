import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type Member = {
  user_id: string;
  role: string;
  display_name: string;
  avatar_url: string | null;
};

type Props = {
  householdId: string | null;
};

const BLUE = '#2563EB';
const PALE_BLUE = '#F3F8FF';

export default function HouseholdMemberStrip({ householdId }: Props) {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadMembers() {
      if (!householdId) {
        setMembers([]);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const { data: memberships, error } = await supabase
          .from('household_members')
          .select('user_id, role')
          .eq('household_id', householdId)
          .eq('status', 'active');

        if (error) throw error;

        const activeMembers = memberships ?? [];
        const userIds = activeMembers.map((member) => member.user_id);

        if (userIds.length === 0) {
          if (!cancelled) setMembers([]);
          return;
        }

        const { data: profiles, error: profileError } = await supabase
          .from('household_profiles')
          .select('user_id, display_name, avatar_path')
          .in('user_id', userIds);

        if (profileError) throw profileError;

        const profileMap = new Map(
          (profiles ?? []).map((profile) => [profile.user_id, profile])
        );

        const results = await Promise.all(
          activeMembers.map(async (member) => {
            const profile = profileMap.get(member.user_id);
            let avatarUrl: string | null = null;

            if (profile?.avatar_path) {
              const { data } = await supabase.storage
                .from('profile-photos')
                .createSignedUrl(profile.avatar_path, 3600);

              avatarUrl = data?.signedUrl ?? null;
            }

            return {
              user_id: member.user_id,
              role: member.role,
              display_name: profile?.display_name?.trim() || 'Household member',
              avatar_url: avatarUrl,
            };
          })
        );

        if (!cancelled) setMembers(results);
      } catch (error) {
        console.error('Could not load household profiles:', error);
        if (!cancelled) setMembers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadMembers();

    return () => {
      cancelled = true;
    };
  }, [householdId]);

  return (
    <View style={{
      backgroundColor: '#FFFFFF',
      borderWidth: 1,
      borderColor: '#DBEAFE',
      borderRadius: 18,
      padding: 18,
      marginBottom: 16,
    }}>
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
      }}>
        <View>
          <Text style={{ color: '#64748B', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 }}>
            YOUR HOUSEHOLD
          </Text>
          <Text style={{ color: '#172B4D', fontSize: 18, fontWeight: '800', marginTop: 3 }}>
            The people at home
          </Text>
        </View>
        <View style={{
          backgroundColor: PALE_BLUE,
          paddingHorizontal: 11,
          paddingVertical: 7,
          borderRadius: 20,
        }}>
          <Text style={{ color: BLUE, fontSize: 12, fontWeight: '800' }}>
            {members.length} {members.length === 1 ? 'member' : 'members'}
          </Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={BLUE} style={{ padding: 18 }} />
      ) : members.length === 0 ? (
        <Text style={{ color: '#64748B', fontSize: 13, paddingVertical: 8 }}>
          Household profiles will appear here when members join.
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {members.map((member) => {
            const initials = member.display_name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase())
              .join('');

            return (
              <View
                key={member.user_id}
                style={{
                  width: 82,
                  alignItems: 'center',
                  marginRight: 14,
                }}
              >
                <View style={{
                  width: 58,
                  height: 58,
                  borderRadius: 29,
                  backgroundColor: '#DBEAFE',
                  borderWidth: 2,
                  borderColor: '#BFDBFE',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}>
                  {member.avatar_url ? (
                    <Image
                      source={{ uri: member.avatar_url }}
                      style={{ width: 58, height: 58 }}
                      resizeMode="cover"
                    />
                  ) : (
                    <Text style={{ color: BLUE, fontSize: 18, fontWeight: '800' }}>
                      {initials || '?'}
                    </Text>
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  style={{
                    color: '#172B4D',
                    fontSize: 12,
                    fontWeight: '700',
                    marginTop: 8,
                    maxWidth: 82,
                    textAlign: 'center',
                  }}
                >
                  {member.display_name}
                </Text>
                <Text style={{
                  color: '#64748B',
                  fontSize: 10,
                  marginTop: 3,
                  textTransform: 'capitalize',
                }}>
                  {member.role === 'owner' ? 'Owner' : member.role === 'admin' ? 'Admin' : 'Member'}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}
