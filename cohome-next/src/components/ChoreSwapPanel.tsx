
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type Resident = {
  id: string;
  full_name: string;
  status?: string | null;
};

type Chore = {
  id: string;
  title: string;
  status: 'pending' | 'completed';
  assigned_resident_id: string | null;
  due_date: string | null;
};

type SwapRequest = {
  id: string;
  request_type: 'swap' | 'pickup';
  requester_resident_id: string;
  target_resident_id: string;
  chore_id: string;
  other_chore_id: string | null;
  message: string | null;
  status:
    | 'pending_resident'
    | 'pending_admin'
    | 'approved'
    | 'declined'
    | 'cancelled';
  created_at: string;
  admin_note: string | null;
};

type Props = {
  householdId: string;
  userId: string;
  residents: Resident[];
  chores: Chore[];
  canManage: boolean;
  onChanged: () => void | Promise<void>;
};

const colors = {
  navy: '#172B4D',
  blue: '#2563EB',
  paleBlue: '#F3F8FF',
  border: '#DBEAFE',
  muted: '#64748B',
  white: '#FFFFFF',
  green: '#15803D',
  red: '#B91C1C',
  amber: '#B45309',
};

export default function ChoreSwapPanel({
  householdId,
  userId,
  residents,
  chores,
  canManage,
  onChanged,
}: Props) {
  const [requests, setRequests] = useState<SwapRequest[]>([]);
  const [myResidentId, setMyResidentId] = useState<string | null>(null);
  const [requireApproval, setRequireApproval] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const [mode, setMode] = useState<'pickup' | 'swap'>('pickup');
  const [selectedChoreId, setSelectedChoreId] = useState('');
  const [selectedOtherChoreId, setSelectedOtherChoreId] = useState('');
  const [note, setNote] = useState('');

  const activeResidents = useMemo(
    () => residents.filter((resident) => resident.status === undefined || resident.status === 'active'),
    [residents],
  );

  const residentName = useCallback(
    (id: string) =>
      activeResidents.find((resident) => resident.id === id)?.full_name ??
      'Housemate',
    [activeResidents],
  );

  const choreName = useCallback(
    (id: string | null) =>
      id ? chores.find((chore) => chore.id === id)?.title ?? 'Chore' : 'Chore',
    [chores],
  );

  const myChores = useMemo(
    () =>
      chores.filter(
        (chore) =>
          chore.status === 'pending' &&
          chore.assigned_resident_id === myResidentId,
      ),
    [chores, myResidentId],
  );

  const availableChores = useMemo(
    () =>
      chores.filter(
        (chore) =>
          chore.status === 'pending' &&
          chore.assigned_resident_id !== null &&
          chore.assigned_resident_id !== myResidentId,
      ),
    [chores, myResidentId],
  );

  const loadData = useCallback(async () => {
    if (!householdId || !userId) return;

    setLoading(true);

    const [residentResult, requestResult, settingsResult] = await Promise.all([
      supabase
        .from('household_residents')
        .select('id')
        .eq('household_id', householdId)
        .eq('user_id', userId)
        .eq('status', 'active')
        .maybeSingle(),

      supabase
        .from('household_chore_swap_requests')
        .select('*')
        .eq('household_id', householdId)
        .order('created_at', { ascending: false }),

      supabase
        .from('household_chore_swap_settings')
        .select('require_admin_approval')
        .eq('household_id', householdId)
        .maybeSingle(),
    ]);

    if (residentResult.error) {
      setMessage(residentResult.error.message);
    } else {
      setMyResidentId(residentResult.data?.id ?? null);
    }

    if (requestResult.error) {
      setMessage(requestResult.error.message);
    } else {
      setRequests((requestResult.data ?? []) as SwapRequest[]);
    }

    if (settingsResult.error) {
      setMessage(settingsResult.error.message);
    } else {
      setRequireApproval(
        settingsResult.data?.require_admin_approval ?? false,
      );
    }

    setLoading(false);
  }, [householdId, userId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const runAction = async (
    rpcName: string,
    params: Record<string, unknown>,
    successMessage: string,
  ) => {
    if (busy) return;

    setBusy(true);
    setMessage('');

    const { error } = await supabase.rpc(rpcName, params);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage(successMessage);
      await loadData();
      await onChanged();
    }

    setBusy(false);
  };

  const createRequest = async () => {
    if (!myResidentId) {
      setMessage(
        'Your account is not linked to an active household resident profile.',
      );
      return;
    }

    if (!selectedChoreId) {
      setMessage('Choose a chore first.');
      return;
    }

    if (mode === 'swap' && !selectedOtherChoreId) {
      setMessage('Choose the chore you can exchange it for.');
      return;
    }

    await runAction(
      'create_household_chore_swap_request',
      {
        p_household_id: householdId,
        p_request_type: mode,
        p_chore_id: selectedChoreId,
        p_other_chore_id:
          mode === 'swap' ? selectedOtherChoreId : null,
        p_message: note.trim() || null,
      },
      'Your chore request has been sent.',
    );

    setSelectedChoreId('');
    setSelectedOtherChoreId('');
    setNote('');
  };

  const respond = async (requestId: string, accept: boolean) => {
    await runAction(
      'respond_to_household_chore_swap',
      {
        p_request_id: requestId,
        p_accept: accept,
      },
      accept
        ? 'You accepted the chore request.'
        : 'You declined the chore request.',
    );
  };

  const review = async (requestId: string, approve: boolean) => {
    await runAction(
      'review_household_chore_swap',
      {
        p_request_id: requestId,
        p_approve: approve,
        p_admin_note: null,
      },
      approve
        ? 'The chore change has been approved.'
        : 'The chore request was declined.',
    );
  };

  const cancel = async (requestId: string) => {
    await runAction(
      'cancel_household_chore_swap',
      { p_request_id: requestId },
      'Your request has been cancelled.',
    );
  };

  const toggleApproval = async (value: boolean) => {
    await runAction(
      'set_household_chore_swap_approval',
      {
        p_household_id: householdId,
        p_required: value,
      },
      value
        ? 'Admin approval is now required.'
        : 'Admin approval is no longer required.',
    );
  };

  const pendingIncoming = requests.filter(
    (request) =>
      request.status === 'pending_resident' &&
      request.target_resident_id === myResidentId,
  );

  const pendingAdmin = requests.filter(
    (request) => request.status === 'pending_admin',
  );

  const outgoing = requests.filter(
    (request) =>
      request.requester_resident_id === myResidentId &&
      ['pending_resident', 'pending_admin'].includes(request.status),
  );

  const history = requests.filter((request) =>
    ['approved', 'declined', 'cancelled'].includes(request.status),
  );

  const statusLabel = (status: SwapRequest['status']) => {
    switch (status) {
      case 'pending_resident':
        return 'Waiting for housemate';
      case 'pending_admin':
        return 'Waiting for admin approval';
      case 'approved':
        return 'Approved';
      case 'declined':
        return 'Declined';
      case 'cancelled':
        return 'Cancelled';
    }
  };

  const cardStyle = {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  };

  const buttonStyle = {
    backgroundColor: colors.blue,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center' as const,
  };

  const secondaryButtonStyle = {
    backgroundColor: colors.paleBlue,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center' as const,
  };

  const sectionTitle = (title: string) => (
    <Text
      style={{
        color: colors.navy,
        fontSize: 17,
        fontWeight: '700',
        marginTop: 18,
        marginBottom: 10,
      }}
    >
      {title}
    </Text>
  );

  const choreOption = (
    chore: Chore,
    selected: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      key={chore.id}
      onPress={onPress}
      style={{
        ...cardStyle,
        borderColor: selected ? colors.blue : colors.border,
        backgroundColor: selected ? colors.paleBlue : colors.white,
      }}
    >
      <Text style={{ color: colors.navy, fontWeight: '600' }}>
        {selected ? '✓ ' : ''}
        {chore.title}
      </Text>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
        Assigned to {residentName(chore.assigned_resident_id ?? '')}
        {chore.due_date ? ` • Due ${chore.due_date}` : ''}
      </Text>
    </Pressable>
  );

  const requestCard = (request: SwapRequest, actions?: React.ReactNode) => (
    <View key={request.id} style={cardStyle}>
      <Text style={{ color: colors.navy, fontWeight: '700' }}>
        {request.request_type === 'pickup'
          ? 'Chore pickup'
          : 'Chore exchange'}
      </Text>

      <Text style={{ color: colors.navy, marginTop: 6 }}>
        {request.request_type === 'pickup'
          ? `${residentName(request.requester_resident_id)} wants to take ${choreName(request.chore_id)} from ${residentName(request.target_resident_id)}.`
          : `${residentName(request.requester_resident_id)} and ${residentName(request.target_resident_id)} want to exchange ${choreName(request.chore_id)} and ${choreName(request.other_chore_id)}.`}
      </Text>

      {request.message ? (
        <Text style={{ color: colors.muted, marginTop: 6 }}>
          Note: {request.message}
        </Text>
      ) : null}

      <Text
        style={{
          color:
            request.status === 'approved'
              ? colors.green
              : request.status === 'declined'
                ? colors.red
                : colors.amber,
          fontWeight: '600',
          fontSize: 12,
          marginTop: 8,
        }}
      >
        {statusLabel(request.status)}
      </Text>

      {actions ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            marginTop: 10,
          }}
        >
          {actions}
        </View>
      ) : null}
    </View>
  );

  const actionButton = (
    label: string,
    onPress: () => void,
    secondary = false,
  ) => (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={{
        ...(secondary ? secondaryButtonStyle : buttonStyle),
        marginRight: 8,
        marginBottom: 8,
        opacity: busy ? 0.6 : 1,
      }}
    >
      <Text
        style={{
          color: secondary ? colors.navy : colors.white,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );

  if (loading) {
    return (
      <View style={{ padding: 24, alignItems: 'center' }}>
        <ActivityIndicator color={colors.blue} />
        <Text style={{ color: colors.muted, marginTop: 8 }}>
          Loading chore swaps...
        </Text>
      </View>
    );
  }

  return (
    <View style={{ marginTop: 12 }}>
      <View
        style={{
          backgroundColor: colors.paleBlue,
          borderRadius: 16,
          padding: 16,
          marginBottom: 12,
        }}
      >
        <Text
          style={{
            fontSize: 20,
            fontWeight: '800',
            color: colors.navy,
          }}
        >
          Chore swaps
        </Text>
        <Text style={{ color: colors.muted, marginTop: 5 }}>
          Need to trade a chore or take one off a housemate's hands? Send a
          request and agree on the change before assignments are updated.
        </Text>
      </View>

      {message ? (
        <Text
          style={{
            color: message.toLowerCase().includes('error')
              ? colors.red
              : colors.navy,
            marginBottom: 10,
          }}
        >
          {message}
        </Text>
      ) : null}

      {!myResidentId ? (
        <View style={cardStyle}>
          <Text style={{ color: colors.red }}>
            Your account isn't linked to an active household resident profile,
            so you can't request or accept swaps yet.
          </Text>
        </View>
      ) : (
        <>
          {sectionTitle('Request a change')}

          <View style={{ flexDirection: 'row', marginBottom: 10 }}>
            {actionButton(
              'Pick up a chore',
              () => {
                setMode('pickup');
                setSelectedChoreId('');
                setSelectedOtherChoreId('');
              },
              mode !== 'pickup',
            )}
            {actionButton(
              'Exchange chores',
              () => {
                setMode('swap');
                setSelectedChoreId('');
                setSelectedOtherChoreId('');
              },
              mode !== 'swap',
            )}
          </View>

          <View style={cardStyle}>
            <Text
              style={{
                color: colors.navy,
                fontWeight: '700',
                marginBottom: 8,
              }}
            >
              {mode === 'pickup'
                ? 'Choose a housemate’s chore'
                : 'Choose one of your chores'}
            </Text>

            {(mode === 'pickup' ? availableChores : myChores).length === 0 ? (
              <Text style={{ color: colors.muted }}>
                {mode === 'pickup'
                  ? 'There are no available pending chores to pick up.'
                  : 'You have no pending assigned chores to exchange.'}
              </Text>
            ) : (
              (mode === 'pickup' ? availableChores : myChores).map((chore) =>
                choreOption(
                  chore,
                  selectedChoreId === chore.id,
                  () => setSelectedChoreId(chore.id),
                ),
              )
            )}

            {mode === 'swap' ? (
              <>
                <Text
                  style={{
                    color: colors.navy,
                    fontWeight: '700',
                    marginTop: 8,
                    marginBottom: 8,
                  }}
                >
                  Choose the chore you can take
                </Text>

                {availableChores.length === 0 ? (
                  <Text style={{ color: colors.muted }}>
                    No other pending chores are available to exchange.
                  </Text>
                ) : (
                  availableChores.map((chore) =>
                    choreOption(
                      chore,
                      selectedOtherChoreId === chore.id,
                      () => setSelectedOtherChoreId(chore.id),
                    ),
                  )
                )}
              </>
            ) : null}

            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Optional note to your housemate"
              placeholderTextColor="#94A3B8"
              multiline
              style={{
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 10,
                padding: 11,
                minHeight: 65,
                color: colors.navy,
                marginTop: 8,
                marginBottom: 12,
                textAlignVertical: 'top',
              }}
            />

            <Pressable
              onPress={() => void createRequest()}
              disabled={busy}
              style={{ ...buttonStyle, opacity: busy ? 0.6 : 1 }}
            >
              <Text style={{ color: colors.white, fontWeight: '700' }}>
                {busy ? 'Please wait...' : 'Send request'}
              </Text>
            </Pressable>
          </View>

          {sectionTitle('Requests for you')}
          {pendingIncoming.length === 0 ? (
            <Text style={{ color: colors.muted }}>
              No housemates are waiting for your response.
            </Text>
          ) : (
            pendingIncoming.map((request) =>
              requestCard(
                request,
                <>
                  {actionButton(
                    'Accept',
                    () => void respond(request.id, true),
                  )}
                  {actionButton(
                    'Decline',
                    () => void respond(request.id, false),
                    true,
                  )}
                </>,
              ),
            )
          )}

          {sectionTitle('Your pending requests')}
          {outgoing.length === 0 ? (
            <Text style={{ color: colors.muted }}>
              You don't have any pending requests.
            </Text>
          ) : (
            outgoing.map((request) =>
              requestCard(
                request,
                actionButton(
                  'Cancel request',
                  () => void cancel(request.id),
                  true,
                ),
              ),
            )
          )}
        </>
      )}

      {canManage ? (
        <>
          {sectionTitle('Admin settings')}
          <View style={cardStyle}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={{ color: colors.navy, fontWeight: '700' }}>
                  Require admin approval
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
                  Housemates must agree first. An owner or admin then approves
                  the assignment change.
                </Text>
              </View>
              <Switch
                value={requireApproval}
                onValueChange={(value) => void toggleApproval(value)}
                trackColor={{ true: colors.blue, false: '#CBD5E1' }}
              />
            </View>
          </View>

          {sectionTitle('Awaiting admin approval')}
          {pendingAdmin.length === 0 ? (
            <Text style={{ color: colors.muted }}>
              No requests are waiting for admin approval.
            </Text>
          ) : (
            pendingAdmin.map((request) =>
              requestCard(
                request,
                <>
                  {actionButton(
                    'Approve',
                    () => void review(request.id, true),
                  )}
                  {actionButton(
                    'Decline',
                    () => void review(request.id, false),
                    true,
                  )}
                </>,
              ),
            )
          )}
        </>
      ) : null}

      {sectionTitle('Recent swap activity')}
      {history.length === 0 ? (
        <Text style={{ color: colors.muted }}>
          Completed and declined requests will appear here.
        </Text>
      ) : (
        history.slice(0, 10).map((request) => requestCard(request))
      )}
    </View>
  );
}
