import HomeDashboard from './src/components/HomeDashboard';
import { PaymentHandlesForm, PayButtons } from './src/components/PaymentHandles';
import React, { useEffect, useRef, useState, type ComponentRef } from 'react';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import {
  ActivityIndicator, Linking, Share,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './src/lib/supabase';
import InventoryScreen from './src/components/InventoryScreen';
import HouseholdProfiles from './src/components/HouseholdProfiles';
import HouseholdMemberStrip from './src/components/HouseholdMemberStrip';
import HouseholdHub from './src/components/HouseholdHub';
import MaintenanceScreen from './src/components/MaintenanceScreen';
import NotificationsScreen from './src/components/NotificationsScreen';
import ChoreProofPanel from './src/components/ChoreProofPanel';
import ChoreSwapPanel from './src/components/ChoreSwapPanel';
import ExternalPaymentPanel from './src/components/ExternalPaymentPanel';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const NAV_ITEMS = [
  { label: 'Home', shortLabel: 'Home', symbol: '⌂' },
  { label: 'Chores', shortLabel: 'Chores', symbol: '✓' },
  { label: 'Maintenance', shortLabel: 'Maint.', symbol: '⌂' },
  { label: 'Notifications', shortLabel: 'Alerts', symbol: '♢' },
  { label: 'Money', shortLabel: 'Money', symbol: '$' },
  { label: 'Inventory', shortLabel: 'Items', symbol: '▤' },
  { label: 'Household', shortLabel: 'House', symbol: '♧' },
];

const CONTENT: Record<string, { title: string; description: string }> = {
  Home: {
    title: 'A better way to live together.',
    description: 'Your shared household, organized in one place.',
  },
  Chores: {
    title: 'Chores',
    description: 'Keep everyone on track and your household running smoothly.',
  },
  Maintenance: {
    title: 'Maintenance Center',
    description: 'Repairs, upkeep, and home maintenance in one place.',
  },
  Notifications: {
    title: 'Notifications',
    description: 'Reminders and household updates in one place.',
  },
  Money: {
    title: 'Money',
    description: 'Track shared bills, balances, and payment status.',
  },
  Inventory: {
    title: 'Household inventory',
    description: 'Keep track of shared supplies and what needs restocking.',
  },
  Household: {
    title: 'Your household',
    description: 'Manage residents, invitations, house rules, and announcements.',
  },
};

function AppContent() {
  const { width } = useWindowDimensions();
  const wide = width >= 760;

  const [session, setSession] = useState<Session | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [section, setSection] = useState('Home');
  const mainScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const handledAnnouncementScrollRequest = useRef(0);
  const [announcementScrollRequest, setAnnouncementScrollRequest] = useState(0);
  const [householdHubY, setHouseholdHubY] = useState<number | null>(null);
  const [householdBoardY, setHouseholdBoardY] = useState<number | null>(null);

  useEffect(() => {
    if (
      section !== 'Home' ||
      announcementScrollRequest === 0 ||
      announcementScrollRequest <= handledAnnouncementScrollRequest.current ||
      householdHubY === null ||
      householdBoardY === null ||
      !mainScrollRef.current
    ) {
      return;
    }

    handledAnnouncementScrollRequest.current = announcementScrollRequest;
    mainScrollRef.current?.scrollTo({
      y: Math.max(0, householdHubY + householdBoardY - 18),
      animated: true,
    });
  }, [section, announcementScrollRequest, householdHubY, householdBoardY]);
  const [householdId, setHouseholdId] = useState<string | null>(null);
  const [householdName, setHouseholdName] = useState('');
  const [currentHouseholdName, setCurrentHouseholdName] = useState('');
  const [loadingHousehold, setLoadingHousehold] = useState(false);
  const [creatingHousehold, setCreatingHousehold] = useState(false);
  const [membershipRole, setMembershipRole] = useState<string | null>(null);
  const [householdSubscription, setHouseholdSubscription] = useState<{
    plan: 'free' | 'premium';
    status: 'pending_trial' | 'trialing' | 'active' | 'past_due' | 'canceled' | 'expired';
    trial_started_at: string | null;
    trial_ends_at: string | null;
    current_period_ends_at: string | null;
  } | null>(null);
  const [loadingSubscription, setLoadingSubscription] = useState(false);
  const [subscriptionLoadError, setSubscriptionLoadError] = useState(false);
  const [subscriptionHouseholdId, setSubscriptionHouseholdId] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  useEffect(() => { const handle = (url: string | null | undefined) => { const m = url?.match(/[?&]code=([^&]+)/); if (m) setJoinCode(decodeURIComponent(m[1])); }; Linking.getInitialURL().then(handle); const sub = Linking.addEventListener('url', (e) => handle(e.url)); return () => sub.remove(); }, []);
  const [joiningHousehold, setJoiningHousehold] = useState(false);
  const [creatingInvitation, setCreatingInvitation] = useState(false);
  const [invitationCode, setInvitationCode] = useState('');
  const shareInvite = async () => { if (!invitationCode) return; const link = 'cohome://join?code=' + encodeURIComponent(invitationCode); await Share.share({ message: 'Join our house on Cohome! Tap the link and use invite code: ' + invitationCode + '\n' + link, url: link }); };
  const [invitationMessage, setInvitationMessage] = useState('');
  const [residents, setResidents] = useState<Array<{
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    status: string;
    user_id: string | null;
  }>>([]);
  const [householdAccounts, setHouseholdAccounts] = useState<Array<{
    user_id: string;
    role: string;
    display_name: string;
  }>>([]);
  const [accountPickerResidentId, setAccountPickerResidentId] = useState<string | null>(null);
  const [savingResidentLink, setSavingResidentLink] = useState(false);
  const [residentName, setResidentName] = useState('');
  const [residentEmail, setResidentEmail] = useState('');
  const [residentPhone, setResidentPhone] = useState('');
  const [loadingResidents, setLoadingResidents] = useState(false);
  const [savingResident, setSavingResident] = useState(false);
  const [editingResidentId, setEditingResidentId] = useState<string | null>(null);

  const [chores, setChores] = useState<Array<{
    id: string;
    title: string;
    description: string | null;
    assigned_resident_id: string | null;
    due_date: string | null;
    status: 'pending' | 'completed';
    requires_photo_proof: boolean;
    requires_approval: boolean;
    review_status: 'not_required' | 'pending_review' | 'approved' | 'changes_requested';
    submitted_at: string | null;
    review_note: string | null;
  }>>([]);
  const [choreTitle, setChoreTitle] = useState('');
  const [choreDescription, setChoreDescription] = useState('');
  const [choreAssignee, setChoreAssignee] = useState<string | null>(null);
  const [choreDueDate, setChoreDueDate] = useState('');
  const [choreRequiresPhoto, setChoreRequiresPhoto] = useState(false);
  const [choreRequiresApproval, setChoreRequiresApproval] = useState(false);
  const [loadingChores, setLoadingChores] = useState(false);
  const [choreFilter, setChoreFilter] = useState<'all' | 'pending' | 'overdue' | 'completed'>('all');
  const [savingChore, setSavingChore] = useState(false);

  const [charges, setCharges] = useState<Array<{
    id: string;
    title: string;
    total_amount: number;
    due_date: string | null;
  }>>([]);
  const [chargeShares, setChargeShares] = useState<Array<{
    id: string;
    charge_id: string;
    resident_id: string;
    amount_owed: number;
  }>>([]);
  const [chargePayments, setChargePayments] = useState<Array<{
    id: string;
    share_id: string;
    amount_paid: number;
  }>>([]);
  const [chargeTitle, setChargeTitle] = useState('');
  const [chargeAmount, setChargeAmount] = useState('');
  const [chargeDueDate, setChargeDueDate] = useState('');
  const [allocationMode, setAllocationMode] = useState<'equal' | 'single' | 'custom'>('equal');
  const [selectedResidentIds, setSelectedResidentIds] = useState<string[] | null>(null);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [loadingMoney, setLoadingMoney] = useState(false);
  const [savingCharge, setSavingCharge] = useState(false);
  const [savingPaymentShareId, setSavingPaymentShareId] = useState<string | null>(null);



  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setMessage(error.message);
      setSession(data.session);
      setCheckingSession(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const pushUserId = session?.user?.id;
    if (Platform.OS === 'web' || !pushUserId) return;

    let cancelled = false;

    async function registerPushToken() {
      if (!Device.isDevice) return;

      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Default',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#2563EB',
        });
      }

      const permission = await Notifications.getPermissionsAsync();
      let finalStatus = permission.status;

      if (finalStatus !== 'granted') {
        const requested = await Notifications.requestPermissionsAsync();
        finalStatus = requested.status;
      }

      if (finalStatus !== 'granted' || cancelled) return;

      const projectId =
        Constants.easConfig?.projectId ??
        Constants.expoConfig?.extra?.eas?.projectId;

      if (!projectId) {
        console.warn(
          'Cohome push registration is waiting for an Expo EAS project ID.'
        );
        return;
      }

      const expoPushToken = (
        await Notifications.getExpoPushTokenAsync({ projectId })
      ).data;

      if (cancelled) return;

      const { error } = await supabase
        .from('household_push_tokens')
        .upsert(
          {
            user_id: pushUserId,
            expo_push_token: expoPushToken,
            platform: Platform.OS,
            device_name: Device.deviceName ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,expo_push_token' }
        );

      if (error) {
        console.warn('Cohome push token registration failed:', error.message);
      }
    }

    void registerPushToken().catch((error) => {
      console.warn('Cohome push registration unavailable:', error);
    });

    return () => {
      cancelled = true;
    };
  }, [session?.user.id]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const category =
          response.notification.request.content.data?.category;

        const destinations: Record<string, string> = {
          chores: 'Chores',
          bills: 'Money',
          maintenance: 'Maintenance',
          inventory: 'Inventory',
          announcements: 'Home',
        };

        const destination =
          typeof category === 'string' ? destinations[category] : undefined;

        if (destination) setSection(destination);
      });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    let active = true;

    async function loadHousehold() {
      if (!session?.user) {
        setHouseholdId(null);
        setCurrentHouseholdName('');
        setMembershipRole(null);
        setLoadingHousehold(false);
        return;
      }

      setLoadingHousehold(true);
      const { data, error } = await supabase
        .from('household_members')
        .select('household_id, role')
        .eq('user_id', session.user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();

      if (!active) return;

      if (error) {
        setMessage(error.message);
        setHouseholdId(null);
      } else if (data?.household_id) {
        setHouseholdId(data.household_id);
        setMembershipRole(data.role ?? null);
        const { data: household, error: householdError } = await supabase
          .from('households')
          .select('name')
          .eq('id', data.household_id)
          .maybeSingle();
        if (!active) return;
        if (householdError) {
          setMessage(householdError.message);
          setCurrentHouseholdName('');
        } else {
          setCurrentHouseholdName(household?.name ?? '');
        }
      } else {
        setHouseholdId(null);
        setCurrentHouseholdName('');
        setMembershipRole(null);
      }

      setLoadingHousehold(false);
    }

    void loadHousehold();
    return () => {
      active = false;
    };
  }, [session?.user.id]);

  useEffect(() => {
    let active = true;

    async function loadHouseholdSubscription() {
      if (!householdId) {
        setHouseholdSubscription(null);
        setSubscriptionHouseholdId(null);
        setSubscriptionLoadError(false);
        setLoadingSubscription(false);
        return;
      }

      setSubscriptionHouseholdId(householdId);
      setHouseholdSubscription(null);
      setSubscriptionLoadError(false);
      setLoadingSubscription(true);

      const { data, error } = await supabase
        .from('household_subscriptions')
        .select(
          'plan, status, trial_started_at, trial_ends_at, current_period_ends_at'
        )
        .eq('household_id', householdId)
        .maybeSingle();

      if (!active) return;

      if (error) {
        console.warn('Could not load household subscription:', error.message);
        setHouseholdSubscription(null);
        setSubscriptionLoadError(true);
      } else {
        setHouseholdSubscription(data ?? null);
      }

      setLoadingSubscription(false);
    }

    void loadHouseholdSubscription();

    return () => {
      active = false;
    };
  }, [householdId]);

  async function loadResidents() {
    if (!householdId) return;
    setLoadingResidents(true);
    setMessage('');

    try {
      const [residentResult, memberResult] = await Promise.all([
        supabase
          .from('household_residents')
          .select('id, full_name, email, phone, status, user_id')
          .eq('household_id', householdId)
          .order('created_at', { ascending: true }),
        supabase
          .from('household_members')
          .select('user_id, role')
          .eq('household_id', householdId)
          .eq('status', 'active'),
      ]);

      if (residentResult.error) throw residentResult.error;
      if (memberResult.error) throw memberResult.error;

      const accounts = memberResult.data ?? [];
      let profileMap: Record<string, string> = {};

      if (accounts.length) {
        const { data, error } = await supabase
          .from('household_profiles')
          .select('user_id, display_name')
          .in('user_id', accounts.map((account) => account.user_id));

        if (error) throw error;

        profileMap = Object.fromEntries(
          (data ?? []).map((profile) => [
            profile.user_id,
            profile.display_name?.trim() || 'Household member',
          ])
        );
      }

      setResidents(residentResult.data ?? []);
      setHouseholdAccounts(accounts.map((account) => ({
        user_id: account.user_id,
        role: account.role,
        display_name: profileMap[account.user_id] || 'Household member',
      })));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setLoadingResidents(false);
    }
  }

  async function linkResidentAccount(residentId: string, accountUserId: string | null) {
    if (
      !householdId ||
      !['owner', 'admin'].includes(membershipRole ?? '') ||
      savingResidentLink
    ) return;

    setSavingResidentLink(true);
    setMessage('');

    try {
      const { error } = await supabase
        .from('household_residents')
        .update({ user_id: accountUserId })
        .eq('id', residentId)
        .eq('household_id', householdId);

      if (error) throw error;

      setAccountPickerResidentId(null);
      await loadResidents();
      setMessage(accountUserId
        ? 'Resident account linked successfully.'
        : 'Resident account unlinked successfully.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSavingResidentLink(false);
    }
  }

  useEffect(() => {
    if (
      householdId &&
      (section === 'Home' || section === 'Household' ||
        section === 'Chores' || section === 'Money')
    ) {
      void loadResidents();
    }
    if (householdId && (section === 'Home' || section === 'Chores')) {
      void loadChores();
    }
    if (householdId && (section === 'Home' || section === 'Money')) {
      void loadMoney();
    }
  }, [section, householdId, membershipRole]);

  async function addResident() {
    if (!householdId || !residentName.trim()) {
      setMessage('Please enter the resident’s name.');
      return;
    }

    setSavingResident(true);
    setMessage('');
    const { error } = await supabase.from('household_residents').insert({
      household_id: householdId,
      full_name: residentName.trim(),
      email: residentEmail.trim() || null,
      phone: residentPhone.trim() || null,
    });

    if (error) {
      setMessage(error.message);
    } else {
      setResidentName('');
      setResidentEmail('');
      setResidentPhone('');
      await loadResidents();
      setMessage('Resident added successfully.');
    }
    setSavingResident(false);
  }

  function startEditingResident(resident: {
    id: string;
    full_name: string;
    email: string | null;
    phone: string | null;
  }) {
    setEditingResidentId(resident.id);
    setResidentName(resident.full_name);
    setResidentEmail(resident.email ?? '');
    setResidentPhone(resident.phone ?? '');
    setMessage('');
  }

  function cancelEditingResident() {
    setEditingResidentId(null);
    setResidentName('');
    setResidentEmail('');
    setResidentPhone('');
    setMessage('');
  }

  async function saveResident() {
    if (!householdId || !editingResidentId || !residentName.trim()) {
      setMessage('Please enter the resident’s name.');
      return;
    }

    setSavingResident(true);
    setMessage('');

    const { error } = await supabase
      .from('household_residents')
      .update({
        full_name: residentName.trim(),
        email: residentEmail.trim() || null,
        phone: residentPhone.trim() || null,
      })
      .eq('id', editingResidentId)
      .eq('household_id', householdId);

    if (error) {
      setMessage(error.message);
    } else {
      cancelEditingResident();
      await loadResidents();
      setMessage('Resident updated successfully.');
    }

    setSavingResident(false);
  }

  async function toggleResidentStatus(resident: {
    id: string;
    full_name: string;
    status: string;
  }) {
    if (!householdId) return;

    const nextStatus = resident.status === 'left' ? 'active' : 'left';
    setMessage('');

    const { error } = await supabase
      .from('household_residents')
      .update({ status: nextStatus })
      .eq('id', resident.id)
      .eq('household_id', householdId);

    if (error) {
      setMessage(error.message);
    } else {
      await loadResidents();
      setMessage(
        nextStatus === 'left'
          ? `${resident.full_name} moved to former residents.`
          : `${resident.full_name} is active again.`
      );
    }
  }

  async function loadChores() {
    if (!householdId) return;

    setLoadingChores(true);
    const { data, error } = await supabase
      .from('household_chores')
      .select('id, title, description, assigned_resident_id, due_date, status, requires_photo_proof, requires_approval, review_status, submitted_at, review_note')
      .eq('household_id', householdId)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setChores(data ?? []);
    }

    setLoadingChores(false);
  }

  async function createChore() {
    if (!householdId || !choreTitle.trim()) {
      setMessage('Please enter a chore title.');
      return;
    }

    if (
      choreDueDate.trim() &&
      !/^\d{4}-\d{2}-\d{2}$/.test(choreDueDate.trim())
    ) {
      setMessage('Enter the due date as YYYY-MM-DD, or leave it blank.');
      return;
    }

    setSavingChore(true);
    setMessage('');

    const { error } = await supabase.from('household_chores').insert({
      household_id: householdId,
      title: choreTitle.trim(),
      description: choreDescription.trim() || null,
      assigned_resident_id: choreAssignee,
      due_date: choreDueDate.trim() || null,
      requires_photo_proof: choreRequiresPhoto,
      requires_approval: choreRequiresApproval,
    });

    if (error) {
      setMessage(error.message);
    } else {
      setChoreTitle('');
      setChoreDescription('');
      setChoreAssignee(null);
      setChoreDueDate('');
      setChoreRequiresPhoto(false);
      setChoreRequiresApproval(false);
      await loadChores();
      setMessage('Chore added successfully.');
    }

    setSavingChore(false);
  }

  async function toggleChoreStatus(chore: {
    id: string;
    status: 'pending' | 'completed';
  }) {
    if (!householdId) return;

    const nextStatus = chore.status === 'completed' ? 'pending' : 'completed';
    setMessage('');

    const { error } = await supabase
      .from('household_chores')
      .update({
        status: nextStatus,
        completed_at: nextStatus === 'completed' ? new Date().toISOString() : null,
        ...(nextStatus === 'pending'
          ? {
              review_status: 'not_required',
              submitted_at: null,
              reviewed_at: null,
              reviewed_by: null,
              review_note: null,
            }
          : {}),
      })
      .eq('id', chore.id)
      .eq('household_id', householdId);

    if (error) {
      setMessage(error.message);
    } else {
      await loadChores();
      setMessage(nextStatus === 'completed' ? 'Chore marked complete.' : 'Chore reopened.');
    }
  }


  async function loadMoney() {
    if (!householdId) return;

    setLoadingMoney(true);
    setMessage('');

    const [chargeResult, shareResult, paymentResult] = await Promise.all([
      supabase
        .from('household_charges')
        .select('id, title, total_amount, due_date')
        .eq('household_id', householdId)
        .order('created_at', { ascending: false }),
      supabase
        .from('household_charge_shares')
        .select('id, charge_id, resident_id, amount_owed')
        .eq('household_id', householdId),
      supabase
        .from('household_charge_payments')
        .select('id, share_id, amount_paid')
        .eq('household_id', householdId),
    ]);

    const error = chargeResult.error || shareResult.error || paymentResult.error;
    if (error) {
      setMessage(error.message);
    } else {
      setCharges((chargeResult.data ?? []) as typeof charges);
      setChargeShares((shareResult.data ?? []) as typeof chargeShares);
      setChargePayments((paymentResult.data ?? []) as typeof chargePayments);
    }

    setLoadingMoney(false);
  }

  async function createCharge() {
    if (!householdId || !chargeTitle.trim()) {
      setMessage('Please enter a bill name.');
      return;
    }

    const amount = Number(chargeAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !/^\d+(\.\d{1,2})?$/.test(chargeAmount.trim())) {
      setMessage('Enter a valid amount, such as 85 or 85.50.');
      return;
    }

    if (chargeDueDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(chargeDueDate.trim())) {
      setMessage('Enter the due date as YYYY-MM-DD, or leave it blank.');
      return;
    }

    const activeResidents = residents.filter((resident) => resident.status === 'active');
    if (activeResidents.length === 0) {
      setMessage('Add at least one active resident before creating a bill.');
      return;
    }

    const selectedIds = selectedResidentIds ??
      activeResidents.map((resident) => resident.id);
    const selectedResidents = activeResidents.filter((resident) =>
      selectedIds.includes(resident.id)
    );

    if (selectedResidents.length === 0) {
      setMessage('Select at least one resident to assign this bill to.');
      return;
    }
    if (allocationMode === 'single' && selectedResidents.length !== 1) {
      setMessage('For a one-person assignment, select exactly one resident.');
      return;
    }

    const totalCents = Math.round(amount * 100);
    let assignedCents: number[];

    if (allocationMode === 'custom') {
      const rawAmounts = selectedResidents.map((resident) =>
        (customAmounts[resident.id] ?? '').trim()
      );
      if (rawAmounts.some((value) =>
        !/^\d+(\.\d{1,2})?$/.test(value) ||
        !Number.isFinite(Number(value))
      )) {
        setMessage('Enter a valid amount for every selected resident.');
        return;
      }
      assignedCents = rawAmounts.map((value) => Math.round(Number(value) * 100));
      if (assignedCents.some((value) => value < 0)) {
        setMessage('Resident amounts cannot be negative.');
        return;
      }
      if (assignedCents.reduce((sum, value) => sum + value, 0) !== totalCents) {
        setMessage('Custom amounts must add up exactly to the bill total.');
        return;
      }
    } else if (allocationMode === 'single') {
      assignedCents = [totalCents];
    } else {
      const baseCents = Math.floor(totalCents / selectedResidents.length);
      const extraCents = totalCents % selectedResidents.length;
      assignedCents = selectedResidents.map((_, index) =>
        baseCents + (index < extraCents ? 1 : 0)
      );
    }

    setSavingCharge(true);
    setMessage('');

    const { data: charge, error: chargeError } = await supabase
      .from('household_charges')
      .insert({
        household_id: householdId,
        title: chargeTitle.trim(),
        total_amount: amount.toFixed(2),
        due_date: chargeDueDate.trim() || null,
      })
      .select('id')
      .single();

    if (chargeError || !charge) {
      setMessage(chargeError?.message || 'Could not create the bill.');
      setSavingCharge(false);
      return;
    }

    const shares = selectedResidents.map((resident, index) => ({
      household_id: householdId,
      charge_id: charge.id,
      resident_id: resident.id,
      amount_owed: (assignedCents[index] / 100).toFixed(2),
    }));

    const { error: sharesError } = await supabase
      .from('household_charge_shares')
      .insert(shares);

    if (sharesError) {
      setMessage(
        `The bill was created, but its resident shares could not be saved: ${sharesError.message} Please contact support before retrying this bill.`
      );
    } else {
      setChargeTitle('');
      setChargeAmount('');
      setChargeDueDate('');
      setSelectedResidentIds(null);
      setCustomAmounts({});
      await loadMoney();
      setMessage('Bill created and assigned to the selected residents.');
    }

    setSavingCharge(false);
  }

  async function recordSharePayment(share: {
    id: string;
    amount_owed: number;
  }) {
    if (!householdId) return;

    const alreadyPaid = chargePayments
      .filter((payment) => payment.share_id === share.id)
      .reduce((sum, payment) => sum + Number(payment.amount_paid), 0);
    const remaining = Math.round((Number(share.amount_owed) - alreadyPaid) * 100) / 100;

    if (remaining <= 0) {
      setMessage('This share is already paid in full.');
      return;
    }

    setSavingPaymentShareId(share.id);
    setMessage('');

    const { error } = await supabase
      .from('household_charge_payments')
      .insert({
        household_id: householdId,
        share_id: share.id,
        amount_paid: remaining.toFixed(2),
      });

    if (error) {
      setMessage(error.message);
    } else {
      await loadMoney();
      setMessage('Payment recorded successfully.');
    }

    setSavingPaymentShareId(null);
  }

  async function createInvitation() {
    if (!householdId) return;

    setInvitationMessage('');
    setCreatingInvitation(true);

    try {
      const { data, error } = await supabase.rpc('create_household_invitation', {
        p_household_id: householdId,
        p_expires_in_hours: 168,
        p_max_uses: 10,
      });

      if (error) throw error;
      if (typeof data !== 'string' || !data) {
        throw new Error('The invitation was created, but no code was returned.');
      }

      setInvitationCode(data);
      setInvitationMessage('Invite code ready. It expires in 7 days and can be used up to 10 times.');
    } catch (error) {
      setInvitationMessage(
        error instanceof Error ? error.message : 'Could not create an invitation. Please try again.'
      );
    } finally {
      setCreatingInvitation(false);
    }
  }

  async function loadInvitations() {
    if (!householdId || !['owner', 'admin'].includes(membershipRole ?? '')) return;

    setInvitationMessage('');
    const { data, error } = await supabase.rpc('get_household_invitations', {
      p_household_id: householdId,
    });

    if (error) {
      setInvitationMessage(error.message);
      return;
    }

    if (Array.isArray(data) && data.length > 0) {
      setInvitationCode(data[0].code);
      setInvitationMessage('Showing your latest active invite code.');
    } else {
      setInvitationCode('');
      setInvitationMessage('There are no active invite codes yet. Generate one to invite someone.');
    }
  }

  async function joinHousehold() {
    const code = joinCode.trim();

    if (!code) {
      setMessage('Enter the invitation code you received.');
      return;
    }

    setMessage('');
    setJoiningHousehold(true);

    try {
      const { data, error } = await supabase.rpc('join_household_with_invitation', {
        p_code: code,
      });

      if (error) throw error;
      if (typeof data !== 'string' || !data) {
        throw new Error('The household was joined, but its ID was not returned. Please refresh.');
      }

      const { data: household, error: householdError } = await supabase
        .from('households')
        .select('name')
        .eq('id', data)
        .maybeSingle();

      if (householdError) throw householdError;

      setHouseholdId(data);
      setCurrentHouseholdName(household?.name ?? '');
      setMembershipRole('member');
      setJoinCode('');
      setSection('Home');
      setMessage('');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Could not join the household. Check the code and try again.'
      );
    } finally {
      setJoiningHousehold(false);
    }
  }

  async function createHousehold() {
    setMessage('');

    if (!householdName.trim()) {
      setMessage('Please enter a name for your household.');
      return;
    }

    setCreatingHousehold(true);
    try {
      const { data, error } = await supabase.rpc('create_household', {
        p_name: householdName.trim(),
      });

      if (error) throw error;
      if (typeof data !== 'string') {
        throw new Error('The household was created, but its ID was not returned. Please refresh and check again.');
      }

      setHouseholdId(data);
      setMembershipRole('owner');
      setCurrentHouseholdName(householdName.trim());
      setSection('Home');
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not create your household. Please try again.');
    } finally {
      setCreatingHousehold(false);
    }
  }

  async function submitAuth() {
    setMessage('');

    if (!isSupabaseConfigured) {
      setMessage('Supabase is not connected yet. Add your project URL and publishable key to the local .env file first.');
      return;
    }
    if (!email.trim() || !password) {
      setMessage('Enter your email and password to continue.');
      return;
    }
    if (password.length < 6) {
      setMessage('Your password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;

        if (data.session) {
          setMessage('');
        } else {
          setMessage('Account request created. Check your email to confirm your account, then sign in.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
    setSection('Home');
  }

  if (checkingSession) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Opening Cohome…</Text>
      </View>
    );
  }

  if (!session) {
    return (
      <SafeAreaView style={styles.authPage}>
        <StatusBar barStyle="dark-content" />
        <ScrollView contentContainerStyle={styles.authScroll} keyboardShouldPersistTaps="handled">
          <View style={[styles.authLayout, wide && styles.authLayoutWide]}>
            <View style={styles.brandPanel}>
              <View style={styles.logoMark}><Text style={styles.logoGlyph}>⌂</Text></View>
              <Text style={styles.brandName}>cohome</Text>
              <Text style={styles.brandTagline}>Better shared living starts here.</Text>
              {wide && (
                <Text style={styles.brandDescription}>
                  The shared space for the people, responsibilities, and everyday details that make a house a home.
                </Text>
              )}
            </View>
            <View style={styles.authCard}>
              <Text style={styles.eyebrow}>YOUR HOUSEHOLD, IN SYNC</Text>
              <Text style={styles.authTitle}>{mode === 'login' ? 'Welcome back' : 'Make yourself at home'}</Text>
              <Text style={styles.authSubtitle}>
                {mode === 'login' ? 'Sign in to continue to your shared space.' : 'Create your account to get started.'}
              </Text>

              <Text style={styles.fieldLabel}>Email address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor="#8B9994"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Password</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="At least 6 characters"
                placeholderTextColor="#8B9994"
                secureTextEntry
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                style={styles.input}
                onSubmitEditing={submitAuth}
              />

              {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}

              <Pressable
                accessibilityRole="button"
                onPress={submitAuth}
                disabled={busy}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed, busy && styles.disabled]}
              >
                {busy ? <ActivityIndicator color="#FFFFFF" /> : (
                  <Text style={styles.primaryButtonText}>{mode === 'login' ? 'Sign in' : 'Create account'}</Text>
                )}
              </Pressable>

              <View style={styles.switchRow}>
                <Text style={styles.switchText}>
                  {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
                </Text>
                <Pressable onPress={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(''); }}>
                  <Text style={styles.switchLink}>{mode === 'login' ? 'Sign up' : 'Sign in'}</Text>
                </Pressable>
              </View>

              {!isSupabaseConfigured && (
                <View style={styles.setupNotice}>
                  <Text style={styles.setupNoticeTitle}>Backend setup needed</Text>
                  <Text style={styles.setupNoticeText}>
                    The interface is ready to configure, but accounts won't work until we connect a Supabase project.
                  </Text>
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (loadingHousehold) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Finding your household…</Text>
      </View>
    );
  }

  if (!householdId) {
    return (
      <SafeAreaView style={styles.appPage}>
        <StatusBar barStyle="dark-content" />
        <ScrollView contentContainerStyle={styles.authScroll} keyboardShouldPersistTaps="handled">
          <View style={styles.authCard}>
            <View style={styles.logoMark}>
              <Text style={styles.logoGlyph}>⌂</Text>
            </View>
            <Text style={styles.eyebrow}>YOUR SHARED SPACE</Text>
            <Text style={styles.authTitle}>Create your household</Text>
            <Text style={styles.authSubtitle}>
              Start your shared space by giving your household a name. You can invite residents in a later step.
            </Text>
            <Text style={styles.fieldLabel}>Household name</Text>
            <TextInput
              value={householdName}
              onChangeText={setHouseholdName}
              placeholder="e.g. Maple House"
              maxLength={100}
              autoCapitalize="words"
              style={styles.input}
            />
            {!!message && <Text style={styles.message}>{message}</Text>}
            <Pressable
              onPress={createHousehold}
              disabled={creatingHousehold}
              style={[styles.primaryButton, creatingHousehold && styles.disabled]}
            >
              {creatingHousehold ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Create household</Text>
              )}
            </Pressable>
            <View style={{ marginTop: 24, paddingTop: 22, borderTopWidth: 1, borderTopColor: '#DBEAFE' }}>
              <Text style={styles.authTitle}>Join an existing household</Text>
              <Text style={styles.authSubtitle}>
                Already received an invitation code? Enter it below to join your household.
              </Text>
              <Text style={styles.fieldLabel}>Invitation code</Text>
              <TextInput
                value={joinCode}
                onChangeText={setJoinCode}
                placeholder="Paste your invitation code"
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
              <Pressable
                onPress={joinHousehold}
                disabled={joiningHousehold}
                style={[styles.primaryButton, joiningHousehold && styles.disabled]}
              >
                {joiningHousehold ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>Join household</Text>
                )}
              </Pressable>
            </View>
            <Pressable onPress={signOut} style={{ alignItems: 'center', padding: 16 }}>
              <Text style={styles.switchLink}>Sign out</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const outstandingBalance = chargeShares.reduce((total, share) => {
    const paid = chargePayments
      .filter((payment) => payment.share_id === share.id)
      .reduce((sum, payment) => sum + Number(payment.amount_paid), 0);
    return total + Math.max(0, Number(share.amount_owed) - paid);
  }, 0);

  const current = CONTENT[section] ?? CONTENT.Home;

  return (
    <SafeAreaView style={styles.appPage}>
      <StatusBar barStyle="dark-content" />
      <View style={[styles.appLayout, wide && styles.appLayoutWide]}>
        {wide && (
          <View style={styles.sidebar}>
            <View style={styles.sidebarBrand}>
              <View style={styles.smallLogo}><Text style={styles.smallLogoGlyph}>⌂</Text></View>
              <Text style={styles.sidebarBrandText}>cohome</Text>
            </View>
            <ScrollView
              style={{
                flex: 1,
                minHeight: 0,
                scrollbarWidth: 'thin',
                scrollbarColor: '#38527A #111B34',
              } as any}
              contentContainerStyle={{ paddingBottom: 12 }}
              showsVerticalScrollIndicator={true}
            >
              <Text style={styles.navCaption}>YOUR SPACE</Text>
              {NAV_ITEMS.map((item) => (
                <Pressable key={item.label} onPress={() => setSection(item.label)}
                  style={[styles.navItem, section === item.label && styles.navItemActive]}>
                  <Text style={[styles.navSymbol, section === item.label && styles.navTextActive]}>{item.symbol}</Text>
                  <Text style={[styles.navText, section === item.label && styles.navTextActive]}>{item.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.sidebarBottom}>
              <Text style={styles.signedInLabel}>SIGNED IN AS</Text>
              <Text style={styles.signedInEmail} numberOfLines={1}>{session.user.email}</Text>
              <Pressable onPress={signOut} style={styles.signOutButton}>
                <Text style={styles.signOutText}>Sign out</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={styles.mainPanel}>
          {!wide && (
            <View style={styles.mobileHeader}>
              <View style={styles.smallLogo}><Text style={styles.smallLogoGlyph}>⌂</Text></View>
              <Text style={styles.sidebarBrandText}>cohome</Text>
              <View style={{ flex: 1 }} />
              <Pressable onPress={signOut}><Text style={styles.mobileSignOut}>Sign out</Text></Pressable>
            </View>
          )}

          <ScrollView
            ref={mainScrollRef}
            contentContainerStyle={[styles.mainScroll, wide && styles.mainScrollWide]}
          >
            <Text style={styles.eyebrow}>YOUR SHARED SPACE</Text>
            <Text style={styles.pageTitle}>{current.title}</Text>
            <Text style={styles.pageSubtitle}>{current.description}</Text>

            {section === 'Household' ? (
              <>
                {(membershipRole === 'owner' || membershipRole === 'admin') ? (
                  <View style={[styles.residentsPanel, { marginBottom: 16 }]}>
                    <Text style={styles.sectionTitle}>Invite someone to Cohome</Text>
                    <Text style={styles.emptyText}>
                      Share a code with someone who needs to join this household. Codes expire after 7 days and allow up to 10 uses.
                    </Text>

                    <Pressable
                      onPress={createInvitation}
                      disabled={creatingInvitation}
                      style={[styles.primaryButton, creatingInvitation && styles.disabled]}
                    >
                      {creatingInvitation ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text style={styles.primaryButtonText}>Generate invite code</Text>
                      )}
                    </Pressable>

                    <Pressable
                      onPress={loadInvitations}
                      style={{ alignItems: 'center', padding: 12 }}
                    >
                      <Text style={styles.switchLink}>Show active invite code</Text>
                    </Pressable>

                    {invitationCode ? (
                      <View style={{ padding: 16, backgroundColor: '#EFF6FF', borderRadius: 12, marginTop: 8 }}>
                        <Text style={styles.fieldLabel}>Your invitation code</Text>
                        <Text selectable style={{ color: '#1E3A8A', fontSize: 20, fontWeight: '800', letterSpacing: 1 }}>
                          {invitationCode}
                        </Text>
                        <Pressable
                          onPress={shareInvite}
                          style={{ alignItems: 'flex-start', paddingTop: 10 }}
                        >
                          <Text style={styles.switchLink}>Share invite</Text>
                        </Pressable>
                      </View>
                    ) : null}

                    {invitationMessage ? (
                      <Text accessibilityRole="alert" style={[styles.message, { marginTop: 10 }]}>
                        {invitationMessage}
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                {householdId && session?.user.id ? (
                  <HouseholdProfiles
                    householdId={householdId}
                    userId={session.user.id}
                  />
                ) : null}

                <View style={styles.residentsPanel}>
                  <Text style={styles.sectionTitle}>Residents at {currentHouseholdName}</Text>
                <Text style={styles.emptyText}>
                  Add the people who live here. They do not need a Cohome account yet.
                </Text>

                <Text style={styles.fieldLabel}>Full name *</Text>
                <TextInput
                  style={styles.input}
                  value={residentName}
                  onChangeText={setResidentName}
                  placeholder="Enter resident's name"
                  placeholderTextColor="#64748B"
                  autoCapitalize="words"
                />

                <Text style={styles.fieldLabel}>Email (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={residentEmail}
                  onChangeText={setResidentEmail}
                  placeholder="name@example.com"
                  placeholderTextColor="#64748B"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                <Text style={styles.fieldLabel}>Phone (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={residentPhone}
                  onChangeText={setResidentPhone}
                  placeholder="Phone number"
                  placeholderTextColor="#64748B"
                  keyboardType="phone-pad"
                />

                {message ? <Text style={styles.message}>{message}</Text> : null}

                <Pressable
                  onPress={editingResidentId ? saveResident : addResident}
                  disabled={savingResident}
                  style={[styles.primaryButton, savingResident && styles.disabled]}
                >
                  {savingResident
                    ? <ActivityIndicator color="#FFFFFF" />
                    : <Text style={styles.primaryButtonText}>
                        {editingResidentId ? 'Save changes' : 'Add resident'}
                      </Text>}
                </Pressable>

                {editingResidentId ? (
                  <Pressable onPress={cancelEditingResident} style={{ alignItems: 'center', padding: 12 }}>
                    <Text style={styles.switchLink}>Cancel editing</Text>
                  </Pressable>
                ) : null}

                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Current residents</Text>
                  <Text style={styles.sectionHint}>
                    {residents.filter((resident) => resident.status !== 'left').length} living here
                  </Text>
                </View>

                {loadingResidents ? (
                  <ActivityIndicator color="#2563EB" />
                ) : residents.filter((resident) => resident.status !== 'left').length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>No current residents</Text>
                    <Text style={styles.emptyText}>Add someone above to get your household list started.</Text>
                  </View>
                ) : residents.filter((resident) => resident.status !== 'left').map((resident) => {
                  const linkedAccount = householdAccounts.find(
                    (account) => account.user_id === resident.user_id
                  );

                  return (
                    <View key={resident.id} style={styles.residentRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.emptyTitle}>{resident.full_name}</Text>
                        {resident.email ? <Text style={styles.emptyText}>{resident.email}</Text> : null}
                        {resident.phone ? <Text style={styles.emptyText}>{resident.phone}</Text> : null}
                        {resident.user_id ? (
                          <Text style={{ color: '#2563EB', fontSize: 11, fontWeight: '700', marginTop: 5 }}>
                            Account linked · {linkedAccount?.display_name || 'Household account'}
                          </Text>
                        ) : (
                          <Text style={{ color: '#64748B', fontSize: 11, marginTop: 5 }}>
                            No Cohome account linked
                          </Text>
                        )}

                        {['owner', 'admin'].includes(membershipRole ?? '') && accountPickerResidentId === resident.id ? (
                          <View style={{
                            marginTop: 10,
                            padding: 10,
                            backgroundColor: '#F3F8FF',
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: '#DBEAFE',
                            gap: 8,
                          }}>
                            <Text style={{ color: '#334155', fontSize: 12, fontWeight: '800' }}>
                              Choose a household account
                            </Text>
                            {householdAccounts.length === 0 ? (
                              <Text style={styles.emptyText}>No active household accounts found.</Text>
                            ) : householdAccounts.map((account) => {
                              const linkedElsewhere = residents.some(
                                (other) => other.id !== resident.id && other.user_id === account.user_id
                              );

                              return (
                                <Pressable
                                  key={account.user_id}
                                  disabled={linkedElsewhere || savingResidentLink}
                                  onPress={() => void linkResidentAccount(resident.id, account.user_id)}
                                  style={{
                                    paddingVertical: 9,
                                    paddingHorizontal: 10,
                                    borderRadius: 8,
                                    backgroundColor: '#FFFFFF',
                                    opacity: linkedElsewhere ? 0.45 : 1,
                                  }}
                                >
                                  <Text style={{ color: '#1E293B', fontSize: 12, fontWeight: '700' }}>
                                    {account.display_name} · {account.role}
                                    {linkedElsewhere ? ' · Already linked' : ''}
                                  </Text>
                                </Pressable>
                              );
                            })}
                            <Pressable
                              onPress={() => setAccountPickerResidentId(null)}
                              style={{ padding: 8, alignSelf: 'flex-start' }}
                            >
                              <Text style={styles.switchLink}>Cancel</Text>
                            </Pressable>
                          </View>
                        ) : null}
                      </View>

                      <View style={{ alignItems: 'flex-end', gap: 8 }}>
                        <Text style={styles.residentStatus}>{resident.status}</Text>
                        <Pressable onPress={() => startEditingResident(resident)} style={{ padding: 8 }}>
                          <Text style={styles.switchLink}>Edit</Text>
                        </Pressable>
                        {['owner', 'admin'].includes(membershipRole ?? '') ? (
                          <Pressable
                            onPress={() => setAccountPickerResidentId(
                              accountPickerResidentId === resident.id ? null : resident.id
                            )}
                            style={{ padding: 8 }}
                          >
                            <Text style={styles.switchLink}>
                              {resident.user_id ? 'Change account' : 'Link account'}
                            </Text>
                          </Pressable>
                        ) : null}
                        {resident.user_id && ['owner', 'admin'].includes(membershipRole ?? '') ? (
                          <Pressable
                            disabled={savingResidentLink}
                            onPress={() => void linkResidentAccount(resident.id, null)}
                            style={{ padding: 8 }}
                          >
                            <Text style={{ color: '#A14D43', fontSize: 12, fontWeight: '700' }}>
                              Unlink account
                            </Text>
                          </Pressable>
                        ) : null}
                        <Pressable onPress={() => void toggleResidentStatus(resident)} style={{ padding: 8 }}>
                          <Text style={{ color: '#A14D43', fontSize: 12, fontWeight: '700' }}>Mark as left</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}

                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Former residents</Text>
                  <Text style={styles.sectionHint}>
                    {residents.filter((resident) => resident.status === 'left').length} former
                  </Text>
                </View>

                {residents.filter((resident) => resident.status === 'left').length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>Former residents will appear here when someone leaves.</Text>
                  </View>
                ) : residents.filter((resident) => resident.status === 'left').map((resident) => (
                  <View key={resident.id} style={styles.residentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.emptyTitle}>{resident.full_name}</Text>
                      {resident.email ? <Text style={styles.emptyText}>{resident.email}</Text> : null}
                      {resident.phone ? <Text style={styles.emptyText}>{resident.phone}</Text> : null}
                    </View>
                    <Pressable onPress={() => void toggleResidentStatus(resident)} style={{ padding: 8 }}>
                      <Text style={styles.switchLink}>Reactivate</Text>
                    </Pressable>
                  </View>
                ))}
              </View>

              </>
            ) : section === 'Money' ? (
              <View style={styles.moneyPage}><PaymentHandlesForm userId={session?.user?.id} householdId={householdId} />
                <View style={styles.moneyHeading}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.moneyEyebrow}>HOUSEHOLD FINANCES</Text>
                  </View>
                </View>

                <View style={styles.moneyStats}>
                  <View style={styles.moneyStatCard}>
                    <Text style={styles.moneyStatIcon}>$</Text>
                    <Text style={styles.moneyStatValue}>
                      {loadingMoney ? '—' : `$${charges.reduce(
                        (total, charge) => total + Number(charge.total_amount || 0),
                        0
                      ).toFixed(2)}`}
                    </Text>
                    <Text style={styles.moneyStatLabel}>Total billed</Text>
                  </View>

                  <View style={styles.moneyStatCard}>
                    <Text style={styles.moneyStatIcon}>◷</Text>
                    <Text style={styles.moneyStatValue}>
                      {loadingMoney ? '—' : `$${chargeShares.reduce((total, share) => {
                        const paid = chargePayments
                          .filter((payment) => payment.share_id === share.id)
                          .reduce((sum, payment) => sum + Number(payment.amount_paid), 0);
                        return total + Math.max(0, Number(share.amount_owed) - paid);
                      }, 0).toFixed(2)}`}
                    </Text>
                    <Text style={styles.moneyStatLabel}>Outstanding</Text>
                  </View>

                  <View style={styles.moneyStatCard}>
                    <Text style={styles.moneyStatIcon}>✓</Text>
                    <Text style={styles.moneyStatValue}>
                      {loadingMoney ? '—' : `$${chargePayments.reduce(
                        (total, payment) => total + Number(payment.amount_paid),
                        0
                      ).toFixed(2)}`}
                    </Text>
                    <Text style={styles.moneyStatLabel}>Paid so far</Text>
                  </View>
                </View>
                <View style={styles.moneyFormCard}>
                  <View style={styles.moneyPanelHeader}>
                    <View style={styles.moneyPanelIcon}>
                      <Text style={styles.moneyPanelIconText}>$</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.moneyPanelTitle}>Add a shared bill</Text>
                      <Text style={styles.moneyPanelSubtitle}>
                        Set the amount, choose how to split it, and assign responsibility.
                      </Text>
                    </View>
                  </View>

                <Text style={styles.fieldLabel}>Bill name *</Text>
                <TextInput
                  style={styles.input}
                  value={chargeTitle}
                  onChangeText={setChargeTitle}
                  placeholder="e.g. Electricity"
                  placeholderTextColor="#64748B"
                />

                <Text style={styles.fieldLabel}>Total amount ($) *</Text>
                <TextInput
                  style={styles.input}
                  value={chargeAmount}
                  onChangeText={setChargeAmount}
                  placeholder="e.g. 125.50"
                  placeholderTextColor="#64748B"
                  keyboardType="decimal-pad"
                />

                <Text style={styles.fieldLabel}>Due date (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={chargeDueDate}
                  onChangeText={setChargeDueDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#64748B"
                  autoCapitalize="none"
                />

                <Text style={styles.fieldLabel}>Assignment method</Text>
                {([
                  { key: 'equal', label: 'Split equally' },
                  { key: 'single', label: 'One person pays all' },
                  { key: 'custom', label: 'Custom amounts' },
                ] as const).map((option) => (
                  <Pressable
                    key={option.key}
                    onPress={() => setAllocationMode(option.key)}
                    style={[
                      styles.moneyOptionRow,
                      allocationMode === option.key && {
                        borderColor: '#2563EB',
                        borderWidth: 2,
                      },
                    ]}
                  >
                    <Text style={styles.emptyTitle}>
                      {allocationMode === option.key ? '● ' : '○ '}{option.label}
                    </Text>
                  </Pressable>
                ))}

                <View style={{ marginTop: 8, marginBottom: 12 }}>
                  <Text style={styles.fieldLabel}>Who is responsible?</Text>
                  <Text style={{ color: '#64748B', fontSize: 12, marginTop: -5, marginBottom: 12 }}>
                    Select the residents who will share this bill.
                  </Text>

                  <View style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 9,
                  }}>
                    {residents
                      .filter((resident) => resident.status === 'active')
                      .map((resident) => {
                        const activeIds = residents
                          .filter((item) => item.status === 'active')
                          .map((item) => item.id);
                        const selectedIds = selectedResidentIds ?? activeIds;
                        const isSelected = selectedIds.includes(resident.id);
                        const initials = resident.full_name
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((part) => part[0]?.toUpperCase())
                          .join('');

                        return (
                          <View key={resident.id} style={{ minWidth: 110, flexGrow: 1, flexBasis: '42%' }}>
                            <Pressable
                              onPress={() => {
                                const current = selectedResidentIds ?? activeIds;
                                const next = current.includes(resident.id)
                                  ? current.filter((id) => id !== resident.id)
                                  : [...current, resident.id];
                                setSelectedResidentIds(next);
                              }}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 8,
                                paddingHorizontal: 10,
                                paddingVertical: 10,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: isSelected ? '#93C5FD' : '#E2E8F0',
                                backgroundColor: isSelected ? '#EFF6FF' : '#FFFFFF',
                              }}
                            >
                              <View style={{
                                width: 29,
                                height: 29,
                                borderRadius: 15,
                                backgroundColor: isSelected ? '#BFDBFE' : '#F1F5F9',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}>
                                <Text style={{
                                  color: isSelected ? '#1D4ED8' : '#64748B',
                                  fontSize: 10,
                                  fontWeight: '900',
                                }}>
                                  {initials || '?'}
                                </Text>
                              </View>
                              <Text
                                numberOfLines={1}
                                style={{
                                  flex: 1,
                                  color: '#172B4D',
                                  fontSize: 12,
                                  fontWeight: '700',
                                }}
                              >
                                {resident.full_name}
                              </Text>
                              <Text style={{
                                color: isSelected ? '#2563EB' : '#94A3B8',
                                fontSize: 15,
                                fontWeight: '900',
                              }}>
                                {isSelected ? '✓' : '+'}
                              </Text>
                            </Pressable>

                            {allocationMode === 'custom' && isSelected ? (
                              <TextInput
                                style={[styles.input, {
                                  marginTop: 6,
                                  fontSize: 13,
                                  paddingVertical: 9,
                                }]}
                                value={customAmounts[resident.id] ?? ''}
                                onChangeText={(value) =>
                                  setCustomAmounts((current) => ({
                                    ...current,
                                    [resident.id]: value,
                                  }))
                                }
                                placeholder="Amount owed ($)"
                                placeholderTextColor="#94A3B8"
                                keyboardType="decimal-pad"
                              />
                            ) : null}
                          </View>
                        );
                      })}
                  </View>
                </View>

                <Text style={styles.emptyText}>
                  {allocationMode === 'equal'
                    ? 'The total is divided evenly among selected residents.'
                    : allocationMode === 'single'
                    ? 'Select exactly one resident to assign the entire bill.'
                    : 'Enter an amount for each selected resident. Amounts must equal the bill total.'}
                </Text>

                {message ? <Text style={styles.message}>{message}</Text> : null}

                <Pressable
                  onPress={() => void createCharge()}
                  disabled={savingCharge}
                  style={[styles.primaryButton, savingCharge && styles.disabled]}
                >
                  {savingCharge
                    ? <ActivityIndicator color="#FFFFFF" />
                    : <Text style={styles.primaryButtonText}>Add bill and assign</Text>}
                </Pressable>

                </View>
                <View style={styles.moneyBalancesCard}>
                <View style={styles.moneyPanelHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.moneyPanelTitle}>Resident balances</Text>
                    <Text style={styles.moneyPanelSubtitle}>
                      See each household member's share and payment status.
                    </Text>
                  </View>
                  <View style={styles.choresCountPill}>
                    <Text style={styles.choresCountText}>
                      {charges.length} {charges.length === 1 ? 'bill' : 'bills'}
                    </Text>
                  </View>
                </View>

                {loadingMoney ? (
                  <ActivityIndicator color="#2563EB" />
                ) : charges.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>No bills yet</Text>
                    <Text style={styles.emptyText}>
                      Add your first shared bill above to start tracking balances.
                    </Text>
                  </View>
                ) : (
                  <>
                    {residents.map((resident) => {
                      const sharesForResident = chargeShares.filter(
                        (share) => share.resident_id === resident.id
                      );

                      const residentOutstanding = sharesForResident.reduce(
                        (total, share) => {
                          const paid = chargePayments
                            .filter((payment) => payment.share_id === share.id)
                            .reduce(
                              (sum, payment) => sum + Number(payment.amount_paid),
                              0
                            );

                          return total + Math.max(
                            0,
                            Number(share.amount_owed) - paid
                          );
                        },
                        0
                      );

                      return (
                        <View key={resident.id} style={styles.moneyResidentCard}>
                          <View style={{ flex: 1, gap: 10 }}>
                            <View style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 11,
                              paddingBottom: 10,
                              borderBottomWidth: 1,
                              borderBottomColor: '#EAF0F8',
                            }}>
                              <View style={{
                                width: 40,
                                height: 40,
                                borderRadius: 20,
                                backgroundColor: '#DBEAFE',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}>
                                <Text style={{
                                  color: '#1D4ED8',
                                  fontSize: 12,
                                  fontWeight: '900',
                                }}>
                                  {resident.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || '?'}
                                </Text>
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{
                                  color: '#172B4D',
                                  fontSize: 14,
                                  fontWeight: '800',
                                }}>
                                  {resident.full_name}
                                </Text>
                                <Text style={{
                                  color: '#64748B',
                                  fontSize: 11,
                                  marginTop: 3,
                                }}>
                                  {sharesForResident.length} {sharesForResident.length === 1 ? 'bill assigned' : 'bills assigned'}
                                </Text>
                              </View>
                              <View style={{
                                alignItems: 'flex-end',
                                backgroundColor: residentOutstanding > 0 ? '#EFF6FF' : '#ECFDF5',
                                paddingHorizontal: 10,
                                paddingVertical: 7,
                                borderRadius: 11,
                              }}>
                                <Text style={{
                                  color: '#64748B',
                                  fontSize: 9,
                                  fontWeight: '700',
                                }}>
                                  STILL OWED
                                </Text>
                                <Text style={{
                                  color: residentOutstanding > 0 ? '#1D4ED8' : '#15803D',
                                  fontSize: 14,
                                  fontWeight: '900',
                                  marginTop: 2,
                                }}>
                                  ${residentOutstanding.toFixed(2)}
                                </Text>
                              </View>
                            </View>

                            {sharesForResident.length === 0 ? (
                              <Text style={styles.emptyText}>
                                No bills assigned.
                              </Text>
                            ) : sharesForResident.map((share) => {
                              const charge = charges.find(
                                (item) => item.id === share.charge_id
                              );
                              const paid = chargePayments
                                .filter((payment) => payment.share_id === share.id)
                                .reduce(
                                  (sum, payment) => sum + Number(payment.amount_paid),
                                  0
                                );
                              const remaining = Math.max(
                                0,
                                Math.round(
                                  (Number(share.amount_owed) - paid) * 100
                                ) / 100
                              );

                              return (
                                <View
                                  key={share.id}
                                  style={{
                                    backgroundColor: '#F8FAFC',
                                    borderWidth: 1,
                                    borderColor: '#E8EEF6',
                                    borderRadius: 12,
                                    padding: 12,
                                    marginTop: 8,
                                    gap: 5,
                                  }}
                                >
                                  <Text style={styles.emptyTitle}>
                                    {charge?.title || 'Unavailable bill'}
                                  </Text>
                                  {charge?.due_date ? (
                                    <Text style={styles.emptyText}>
                                      Due: {charge.due_date}
                                    </Text>
                                  ) : null}
                                  <Text style={styles.emptyText}>
                                    Share: ${Number(share.amount_owed).toFixed(2)}
                                    {' · '}Paid: ${paid.toFixed(2)}
                                  </Text>
                                  <Text style={styles.residentStatus}>
                                    Still owed: ${remaining.toFixed(2)}
                                  </Text>

                                  <ExternalPaymentPanel
                                    householdId={householdId}
                                    shareId={share.id}
                                    residentUserId={resident.user_id}
                                    currentUserId={session?.user.id ?? null}
                                    remaining={remaining}
                                    chargeTitle={charge?.title || 'bill'}
                                    onUpdated={loadMoney}
                                  />

                                  <PayButtons creditorId={(charge as any).created_by ?? (charge as any).paid_by} amount={remaining} note={(charge as any).title ?? 'Cohome bill'} />{remaining > 0 ? (
                                    <Pressable
                                      onPress={() => void recordSharePayment(share)}
                                      disabled={savingPaymentShareId === share.id}
                                      style={[
                                        styles.primaryButton,
                                        savingPaymentShareId === share.id && styles.disabled,
                                      ]}
                                    >
                                      {savingPaymentShareId === share.id
                                        ? <ActivityIndicator color="#FFFFFF" />
                                        : <Text style={styles.primaryButtonText}>
                                            Record full payment
                                          </Text>}
                                    </Pressable>
                                  ) : (
                                    <Text
                                      style={{
                                        color: '#2563EB',
                                        fontWeight: '800',
                                        fontSize: 12,
                                      }}
                                    >
                                      Paid in full
                                    </Text>
                                  )}
                                </View>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}

                    {charges
                      .filter(
                        (charge) =>
                          !chargeShares.some(
                            (share) => share.charge_id === charge.id
                          )
                      )
                      .map((charge) => (
                        <View key={charge.id} style={styles.moneyResidentCard}>
                          <View style={{ flex: 1, gap: 7 }}>
                            <Text style={styles.emptyTitle}>{charge.title}</Text>
                            <Text style={styles.emptyText}>
                              Total: ${Number(charge.total_amount).toFixed(2)}
                            </Text>
                            <Text style={styles.message}>
                              This bill has no saved resident shares. Please resolve
                              this before recording payments.
                            </Text>
                          </View>
                        </View>
                      ))}
                  </>
                )}
                </View>
              </View>
            ) : section === 'Chores' ? (
              <View style={styles.choresPage}>
                <View style={styles.choresHeading}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.choresEyebrow}>HOUSEHOLD MANAGEMENT</Text>
                  </View>
                </View>

                <View style={styles.choresStats}>
                  <View style={styles.choresStatCard}>
                    <Text style={styles.choresStatIcon}>☷</Text>
                    <Text style={styles.choresStatValue}>{chores.length}</Text>
                    <Text style={styles.choresStatLabel}>Total chores</Text>
                  </View>
                  <View style={styles.choresStatCard}>
                    <Text style={styles.choresStatIcon}>◷</Text>
                    <Text style={styles.choresStatValue}>
                      {chores.filter((chore) => chore.status === 'pending').length}
                    </Text>
                    <Text style={styles.choresStatLabel}>Pending</Text>
                  </View>
                  <View style={styles.choresStatCard}>
                    <Text style={styles.choresStatIcon}>✓</Text>
                    <Text style={styles.choresStatValue}>
                      {chores.filter((chore) => chore.status === 'completed').length}
                    </Text>
                    <Text style={styles.choresStatLabel}>Completed</Text>
                  </View>
                  <View style={styles.choresStatCard}>
                    <Text style={styles.choresStatIcon}>!</Text>
                    <Text style={styles.choresStatValue}>
                      {chores.filter((chore) =>
                        chore.status === 'pending' &&
                        chore.due_date !== null &&
                        chore.due_date < (() => {
                          const now = new Date();
                          return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                        })()
                      ).length}
                    </Text>
                    <Text style={styles.choresStatLabel}>Overdue</Text>
                  </View>
                </View>

                <View style={styles.choresFormCard}>
                  <View style={styles.choresPanelHeader}>
                    <View>
                      <Text style={styles.choresPanelTitle}>Create a chore</Text>
                      <Text style={styles.choresPanelSubtitle}>
                        Add a task and decide who's responsible.
                      </Text>
                    </View>
                    <View style={styles.choresAddIcon}>
                      <Text style={styles.choresAddGlyph}>+</Text>
                    </View>
                  </View>

                  <Text style={styles.fieldLabel}>Chore title *</Text>
                  <TextInput
                    style={styles.input}
                    value={choreTitle}
                    onChangeText={setChoreTitle}
                    placeholder="e.g. Clean the bathroom"
                    placeholderTextColor="#94A3B8"
                  />

                  <Text style={styles.fieldLabel}>Description (optional)</Text>
                  <TextInput
                    style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
                    value={choreDescription}
                    onChangeText={setChoreDescription}
                    placeholder="Add any instructions"
                    placeholderTextColor="#94A3B8"
                    multiline
                  />

                  <Text style={styles.fieldLabel}>Due date (optional)</Text>
                  <TextInput
                    style={styles.input}
                    value={choreDueDate}
                    onChangeText={setChoreDueDate}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                  />

                  <Text style={styles.fieldLabel}>Completion requirements</Text>
                  <View style={{ gap: 9, marginBottom: 15 }}>
                    <Pressable
                      onPress={() => setChoreRequiresPhoto((value) => !value)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        padding: 12,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: choreRequiresPhoto ? '#93C5FD' : '#E2E8F0',
                        backgroundColor: choreRequiresPhoto ? '#EFF6FF' : '#FFFFFF',
                      }}
                    >
                      <Text style={{ color: '#2563EB', fontSize: 18, fontWeight: '900' }}>
                        {choreRequiresPhoto ? '☑' : '□'}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#172B4D', fontSize: 12, fontWeight: '800' }}>
                          Require photo proof
                        </Text>
                        <Text style={{ color: '#64748B', fontSize: 11, marginTop: 2 }}>
                          The person completing this chore must upload at least one photo.
                        </Text>
                      </View>
                    </Pressable>

                    <Pressable
                      onPress={() => setChoreRequiresApproval((value) => !value)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        padding: 12,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: choreRequiresApproval ? '#93C5FD' : '#E2E8F0',
                        backgroundColor: choreRequiresApproval ? '#EFF6FF' : '#FFFFFF',
                      }}
                    >
                      <Text style={{ color: '#2563EB', fontSize: 18, fontWeight: '900' }}>
                        {choreRequiresApproval ? '☑' : '□'}
                      </Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: '#172B4D', fontSize: 12, fontWeight: '800' }}>
                          Require household approval
                        </Text>
                        <Text style={{ color: '#64748B', fontSize: 11, marginTop: 2 }}>
                          An owner or admin must review and approve completion.
                        </Text>
                      </View>
                    </Pressable>
                  </View>

                  <Text style={styles.fieldLabel}>Assign to</Text>
                  <View style={styles.choresAssignees}>
                    <Pressable
                      onPress={() => setChoreAssignee(null)}
                      style={[
                        styles.choresAssigneeChip,
                        choreAssignee === null && styles.choresAssigneeChipActive,
                      ]}
                    >
                      <Text style={[
                        styles.choresAssigneeText,
                        choreAssignee === null && styles.choresAssigneeTextActive,
                      ]}>Unassigned</Text>
                    </Pressable>

                    {residents
                      .filter((resident) => resident.status === 'active')
                      .map((resident) => (
                        <Pressable
                          key={resident.id}
                          onPress={() => setChoreAssignee(resident.id)}
                          style={[
                            styles.choresAssigneeChip,
                            choreAssignee === resident.id && styles.choresAssigneeChipActive,
                          ]}
                        >
                          <Text style={[
                            styles.choresAssigneeText,
                            choreAssignee === resident.id && styles.choresAssigneeTextActive,
                          ]}>{resident.full_name}</Text>
                        </Pressable>
                      ))}
                  </View>

                  {message ? <Text style={styles.message}>{message}</Text> : null}

                  <Pressable
                    onPress={() => void createChore()}
                    disabled={savingChore}
                    style={[styles.choresSubmitButton, savingChore && styles.disabled]}
                  >
                    {savingChore
                      ? <ActivityIndicator color="#FFFFFF" />
                      : <Text style={styles.primaryButtonText}>+  Add chore</Text>}
                  </Pressable>
                </View>

                <View style={styles.choresListPanel}>
                  <View style={styles.choresPanelHeader}>
                    <View>
                      <Text style={styles.choresPanelTitle}>Household task list</Text>
                      <Text style={styles.choresPanelSubtitle}>
                        All assigned and outstanding household tasks.
                      </Text>
                    </View>
                    <View style={styles.choresCountPill}>
                      <Text style={styles.choresCountText}>
                        {chores.filter((chore) => chore.status === 'pending').length} pending
                      </Text>
                    </View>
                  </View>

                  <View style={styles.choresFilterRow}>
                    {([
                      { key: 'all', label: 'All', count: chores.length },
                      { key: 'pending', label: 'Pending', count: chores.filter((chore) => chore.status === 'pending').length },
                      { key: 'overdue', label: 'Overdue', count: chores.filter((chore) => {
                        const now = new Date();
                        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                        return chore.status === 'pending' && chore.due_date !== null && chore.due_date < today;
                      }).length },
                      { key: 'completed', label: 'Completed', count: chores.filter((chore) => chore.status === 'completed').length },
                    ] as const).map((filter) => (
                      <Pressable
                        key={filter.key}
                        onPress={() => setChoreFilter(filter.key)}
                        style={[
                          styles.choresFilterChip,
                          choreFilter === filter.key && styles.choresFilterChipActive,
                        ]}
                      >
                        <Text style={[
                          styles.choresFilterText,
                          choreFilter === filter.key && styles.choresFilterTextActive,
                        ]}>
                          {filter.label} ({filter.count})
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {loadingChores ? (
                    <ActivityIndicator color="#2563EB" />
                  ) : chores.length === 0 ? (
                    <View style={styles.choresEmpty}>
                      <Text style={styles.choresEmptyGlyph}>☷</Text>
                      <Text style={styles.choresEmptyTitle}>
                        {chores.length === 0 ? 'A fresh start!' : 'Nothing to show here'}
                      </Text>
                      <Text style={styles.emptyText}>
                        {chores.length === 0
                          ? 'No chores have been added yet. Create your first task above.'
                          : 'There are no chores in this category right now. Try another filter.'}
                      </Text>
                    </View>
                  ) : chores.filter((chore) => {
                    const now = new Date();
                    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                    const overdue = chore.status === 'pending' &&
                      chore.due_date !== null && chore.due_date < today;

                    if (choreFilter === 'pending') return chore.status === 'pending';
                    if (choreFilter === 'overdue') return overdue;
                    if (choreFilter === 'completed') return chore.status === 'completed';
                    return true;
                  }).map((chore) => {
                    const assignee = residents.find(
                      (resident) => resident.id === chore.assigned_resident_id
                    );
                    const now = new Date();
                    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                    const overdue = chore.status === 'pending' &&
                      chore.due_date !== null && chore.due_date < today;

                    return (
                      <View
                        key={chore.id}
                        style={{
                          backgroundColor: '#FFFFFF',
                          borderWidth: 1,
                          borderColor: overdue ? '#FECACA' : chore.status === 'completed' ? '#D1FAE5' : '#DBEAFE',
                          borderRadius: 17,
                          padding: 16,
                          marginBottom: 12,
                          flexDirection: 'row',
                          alignItems: 'flex-start',
                          gap: 12,
                          opacity: chore.status === 'completed' ? 0.82 : 1,
                        }}
                      >
                        <View style={{
                          width: 38,
                          height: 38,
                          borderRadius: 13,
                          backgroundColor: chore.status === 'completed' ? '#DCFCE7' : overdue ? '#FEE2E2' : '#DBEAFE',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                          <Text style={{
                            color: chore.status === 'completed' ? '#15803D' : overdue ? '#B42318' : '#2563EB',
                            fontSize: 17,
                            fontWeight: '900',
                          }}>
                            {chore.status === 'completed' ? '✓' : overdue ? '!' : '☷'}
                          </Text>
                        </View>

                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={{
                            color: '#172B4D',
                            fontSize: 15,
                            fontWeight: '800',
                            textDecorationLine: chore.status === 'completed' ? 'line-through' : 'none',
                          }}>
                            {chore.title}
                          </Text>

                          {chore.description ? (
                            <Text style={{
                              color: '#64748B',
                              fontSize: 12,
                              lineHeight: 18,
                              marginTop: 5,
                            }}>
                              {chore.description}
                            </Text>
                          ) : null}

                          <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 9,
                            marginTop: 12,
                          }}>
                            <View style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              backgroundColor: '#F3F8FF',
                              borderRadius: 20,
                              paddingVertical: 5,
                              paddingHorizontal: 8,
                              gap: 6,
                            }}>
                              <View style={{
                                width: 23,
                                height: 23,
                                borderRadius: 12,
                                backgroundColor: '#BFDBFE',
                                alignItems: 'center',
                                justifyContent: 'center',
                              }}>
                                <Text style={{
                                  color: '#1D4ED8',
                                  fontSize: 9,
                                  fontWeight: '900',
                                }}>
                                  {assignee?.full_name
                                    ? assignee.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
                                    : '?'}
                                </Text>
                              </View>
                              <Text style={{
                                color: '#334155',
                                fontSize: 11,
                                fontWeight: '700',
                              }}>
                                {assignee?.full_name || 'Unassigned'}
                              </Text>
                            </View>

                            {chore.due_date ? (
                              <Text style={{
                                color: overdue ? '#B42318' : '#64748B',
                                fontSize: 11,
                                fontWeight: overdue ? '800' : '600',
                              }}>
                                {overdue ? 'Overdue · ' : 'Due · '}{chore.due_date}
                              </Text>
                            ) : null}
                          </View>

                          <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 10,
                            marginTop: 13,
                          }}>
                            <View style={{
                              backgroundColor: chore.status === 'completed' ? '#DCFCE7' : overdue ? '#FEE2E2' : '#DBEAFE',
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              borderRadius: 20,
                            }}>
                              <Text style={{
                                color: chore.status === 'completed' ? '#15803D' : overdue ? '#B42318' : '#1D4ED8',
                                fontSize: 10,
                                fontWeight: '800',
                              }}>
                                {chore.review_status === 'pending_review'
                                  ? 'AWAITING REVIEW'
                                  : chore.review_status === 'changes_requested'
                                    ? 'CHANGES REQUESTED'
                                    : chore.review_status === 'approved'
                                      ? 'APPROVED'
                                      : chore.status === 'completed'
                                        ? 'COMPLETED'
                                        : overdue ? 'OVERDUE' : 'PENDING'}
                              </Text>
                            </View>

                            {chore.status === 'completed' ||
                              (!chore.requires_photo_proof && !chore.requires_approval) ? (
                              <Pressable
                                onPress={() => void toggleChoreStatus(chore)}
                                accessibilityRole="button"
                                accessibilityLabel={chore.status === 'completed' ? `Reopen ${chore.title}` : `Complete ${chore.title}`}
                                style={{
                                  backgroundColor: chore.status === 'completed' ? '#F1F5F9' : '#2563EB',
                                  paddingHorizontal: 15,
                                  paddingVertical: 9,
                                  borderRadius: 10,
                                }}
                              >
                                <Text style={{
                                  color: chore.status === 'completed' ? '#475569' : '#FFFFFF',
                                  fontSize: 11,
                                  fontWeight: '800',
                                }}>
                                  {chore.status === 'completed' ? 'Reopen' : 'Complete'}
                                </Text>
                              </Pressable>
                            ) : null}
                          </View>

                          <ChoreProofPanel
                            chore={chore}
                            householdId={householdId ?? ''}
                            userId={session.user.id}
                            canReview={['owner', 'admin'].includes(membershipRole ?? '')}
                            onChanged={loadChores}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>

                <ChoreSwapPanel
                  householdId={householdId ?? ''}
                  userId={session.user.id}
                  residents={residents}
                  chores={chores}
                  canManage={['owner', 'admin'].includes(membershipRole ?? '')}
                  onChanged={loadChores}
                />
              </View>
            ) : section === 'Notifications' ? (
              <NotificationsScreen
                householdId={householdId ?? ''}
                userId={session.user.id}
                onOpenNotice={(category) => {
                  if (category === 'announcements') {
                    setAnnouncementScrollRequest((request) => request + 1);
                    setSection('Home');
                    return;
                  }

                  const destination = {
                    chores: 'Chores',
                    bills: 'Money',
                    maintenance: 'Maintenance',
                    inventory: 'Inventory',
                  }[category];

                  setSection(destination);
                }}
              />
            ) : section === 'Maintenance' ? (
              <MaintenanceScreen
                householdId={householdId ?? ''}
                userId={session.user.id}
                membershipRole={membershipRole}
              />
            ) : section === 'Inventory' ? (
              <InventoryScreen householdId={householdId} />
            ) : section === 'Home' ? (
              <>
                <View style={styles.dashboardWelcome}>
                  <HomeDashboard userId={session?.user?.id} householdId={householdId} householdName={currentHouseholdName} onNavigate={(s:string)=>setSection(s as any)} />
<View style={{ flex: 1 }}>
                    <Text style={styles.dashboardWelcomeEyebrow}>HOUSEHOLD OVERVIEW</Text>
                    <Text style={styles.dashboardWelcomeTitle}>
                      Welcome home.
                    </Text>
                    <Text style={styles.dashboardWelcomeText}>
                      Here's what's happening at {currentHouseholdName || 'your household'}.
                    </Text>
                  </View>
                  <View style={styles.dashboardWelcomeIcon}>
                    <Text style={styles.dashboardWelcomeGlyph}>⌂</Text>
                  </View>
                </View>

                <View
                  style={{
                    backgroundColor: '#F3F8FF',
                    borderColor: '#BFDBFE',
                    borderWidth: 1,
                    borderRadius: 18,
                    padding: 18,
                    marginBottom: 18,
                  }}
                >
                  <Text
                    style={{
                      color: '#2563EB',
                      fontSize: 10,
                      fontWeight: '800',
                      letterSpacing: 1.5,
                      marginBottom: 7,
                    }}
                  >
                    COHOME PREMIUM
                  </Text>
                  <Text
                    style={{
                      color: '#1E3A8A',
                      fontSize: 19,
                      fontWeight: '800',
                      marginBottom: 6,
                    }}
                  >
                    Your household plan
                  </Text>

                  {subscriptionHouseholdId !== householdId || loadingSubscription ? (
                    <Text style={{ color: '#64748B', fontSize: 13, lineHeight: 20 }}>
                      Checking your household's plan…
                    </Text>
                  ) : subscriptionLoadError ? (
                    <Text style={{ color: '#64748B', fontSize: 13, lineHeight: 20 }}>
                      We couldn't load your plan details. Your existing household features are still available.
                    </Text>
                  ) : !householdSubscription ? (
                    <Text style={{ color: '#64748B', fontSize: 13, lineHeight: 20 }}>
                      No subscription record was found. Please contact support if this continues.
                    </Text>
                  ) : householdSubscription.plan === 'premium' &&
                    householdSubscription.status === 'pending_trial' ? (
                    <>
                      <Text style={{ color: '#1D4ED8', fontSize: 14, fontWeight: '700' }}>
                        Premium trial coming at launch
                      </Text>
                      <Text style={{ color: '#475569', fontSize: 13, lineHeight: 20, marginTop: 5 }}>
                        Your household is scheduled to receive a 14-day Premium trial when Cohome Premium officially launches. Your trial has not started, and no days are being used.
                      </Text>
                    </>
                  ) : householdSubscription.plan === 'premium' &&
                    householdSubscription.status === 'trialing' &&
                    !!householdSubscription.trial_ends_at &&
                    new Date(householdSubscription.trial_ends_at).getTime() > Date.now() ? (
                    <>
                      <Text style={{ color: '#1D4ED8', fontSize: 14, fontWeight: '700' }}>
                        Premium trial active
                      </Text>
                      <Text style={{ color: '#475569', fontSize: 13, lineHeight: 20, marginTop: 5 }}>
                        {Math.max(
                          1,
                          Math.ceil(
                            (new Date(householdSubscription.trial_ends_at).getTime() - Date.now()) /
                              86400000
                          )
                        )}{' '}
                        days remaining in your household's trial.
                      </Text>
                    </>
                  ) : householdSubscription.plan === 'premium' &&
                    householdSubscription.status === 'active' ? (
                    <>
                      <Text style={{ color: '#1D4ED8', fontSize: 14, fontWeight: '700' }}>
                        Premium subscription active
                      </Text>
                      <Text style={{ color: '#475569', fontSize: 13, lineHeight: 20, marginTop: 5 }}>
                        Premium is active for everyone in this household.
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={{ color: '#334155', fontSize: 14, fontWeight: '700' }}>
                        Free household plan
                      </Text>
                      <Text style={{ color: '#475569', fontSize: 13, lineHeight: 20, marginTop: 5 }}>
                        Your household can continue using Cohome's core management features. Premium upgrades will be available when billing is ready.
                      </Text>
                    </>
                  )}
                </View>

                <HouseholdMemberStrip householdId={householdId} />

                <View onLayout={(event) => setHouseholdHubY(event.nativeEvent.layout.y)}>
                  <HouseholdHub
                    householdId={householdId}
                    userId={session.user.id}
                    membershipRole={membershipRole}
                    onAnnouncementBoardLayout={setHouseholdBoardY}
                  />
                </View>

                <View style={styles.dashboardStats}>
                  <View style={styles.dashboardStatCard}>
                    <Text style={styles.dashboardStatIcon}>♧</Text>
                    <Text style={styles.dashboardStatValue}>
                      {loadingResidents ? '—' : residents.filter((r) => r.status === 'active').length}
                    </Text>
                    <Text style={styles.dashboardStatLabel}>Active residents</Text>
                  </View>
                  <View style={styles.dashboardStatCard}>
                    <Text style={styles.dashboardStatIcon}>✓</Text>
                    <Text style={styles.dashboardStatValue}>
                      {loadingChores ? '—' : chores.filter((c) => {
                        const now = new Date();
                        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                        return c.status === 'pending' && (c.due_date === null || c.due_date >= today);
                      }).length}
                    </Text>
                    <Text style={styles.dashboardStatLabel}>Pending chores</Text>
                  </View>
                  <View style={styles.dashboardStatCard}>
                    <Text style={styles.dashboardStatIcon}>$</Text>
                    <Text style={styles.dashboardStatValue}>
                      {loadingMoney ? '—' : `$${outstandingBalance.toFixed(2)}`}
                    </Text>
                    <Text style={styles.dashboardStatLabel}>Outstanding balance</Text>
                  </View>
                  <View style={styles.dashboardStatCard}>
                    <Text style={styles.dashboardStatIcon}>!</Text>
                    <Text style={[styles.dashboardStatValue, { color: '#B42318' }]}>
                      {loadingChores ? '—' : chores.filter((c) => {
                        const now = new Date();
                        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
                        return c.status === 'pending' && c.due_date !== null && c.due_date < today;
                      }).length}
                    </Text>
                    <Text style={styles.dashboardStatLabel}>Overdue chores</Text>
                  </View>
                </View>

                <View style={styles.dashboardPanel}>
                  <View style={styles.dashboardPanelHeader}>
                    <View>
                      <Text style={styles.dashboardPanelTitle}>Quick access</Text>
                      <Text style={styles.dashboardPanelSubtitle}>Jump straight to what you need</Text>
                    </View>
                  </View>
                  <View style={styles.dashboardQuickActions}>
                    <Pressable onPress={() => setSection('Chores')} style={styles.dashboardQuickAction} accessibilityRole="button" accessibilityLabel="Open chores">
                      <Text style={styles.dashboardQuickActionIcon}>✓</Text>
                      <Text style={styles.dashboardQuickActionText}>Chores</Text>
                    </Pressable>
                    <Pressable onPress={() => setSection('Money')} style={styles.dashboardQuickAction} accessibilityRole="button" accessibilityLabel="Open household finances">
                      <Text style={styles.dashboardQuickActionIcon}>$</Text>
                      <Text style={styles.dashboardQuickActionText}>Money</Text>
                    </Pressable>
                    <Pressable onPress={() => setSection('Household')} style={styles.dashboardQuickAction} accessibilityRole="button" accessibilityLabel="Manage household">
                      <Text style={styles.dashboardQuickActionIcon}>⌂</Text>
                      <Text style={styles.dashboardQuickActionText}>Household</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={[styles.dashboardMainGrid, wide && styles.dashboardMainGridWide]}>
                  <View style={[styles.dashboardPanel, wide && styles.dashboardPanelWide]}>
                    <View style={styles.dashboardPanelHeader}>
                      <View>
                        <Text style={styles.dashboardPanelTitle}>Responsibilities</Text>
                        <Text style={styles.dashboardPanelSubtitle}>What's waiting to get done</Text>
                      </View>
                      <Pressable onPress={() => setSection('Chores')}>
                        <Text style={styles.dashboardLink}>View all</Text>
                      </Pressable>
                    </View>
                    {loadingChores ? (
                      <ActivityIndicator color="#2563EB" />
                    ) : chores.filter((c) => c.status === 'pending').length === 0 ? (
                      <Text style={styles.dashboardEmptyText}>No pending chores. You're all caught up!</Text>
                    ) : chores.filter((c) => c.status === 'pending').slice(0, 4).map((chore) => {
                      const assignee = residents.find((r) => r.id === chore.assigned_resident_id);
                      const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const overdue = chore.due_date !== null && chore.due_date < today;
                      return (
                        <View key={chore.id} style={styles.dashboardListRow}>
                          <View style={styles.dashboardTaskIcon}>
                            <Text style={styles.dashboardTaskGlyph}>✓</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.dashboardRowTitle}>{chore.title}</Text>
                            <Text style={styles.dashboardRowMeta}>
                              {assignee?.full_name || 'Unassigned'}
                              {chore.due_date ? ` · Due ${chore.due_date}` : ''}
                            </Text>
                          </View>
                          <View style={overdue ? styles.dashboardOverduePill : styles.dashboardPendingPill}>
  <Text style={overdue ? styles.dashboardOverdueText : styles.dashboardPendingText}>
    {overdue ? 'Overdue' : 'Pending'}
  </Text>
</View>
                        </View>
                      );
                    })}
                  </View>

                  <View style={[styles.dashboardPanel, wide && styles.dashboardPanelWide]}>
                    <View style={styles.dashboardPanelHeader}>
                      <View>
                        <Text style={styles.dashboardPanelTitle}>Household finances</Text>
                        <Text style={styles.dashboardPanelSubtitle}>Shared bills and balances</Text>
                      </View>
                      <Pressable onPress={() => setSection('Money')}>
                        <Text style={styles.dashboardLink}>View all</Text>
                      </Pressable>
                    </View>
                    {loadingMoney ? (
                      <ActivityIndicator color="#2563EB" />
                    ) : charges.length === 0 ? (
                      <Text style={styles.dashboardEmptyText}>No household bills have been added yet.</Text>
                    ) : charges.slice(0, 4).map((charge) => {
                      const balance = chargeShares
                        .filter((share) => share.charge_id === charge.id)
                        .reduce((total, share) => {
                          const paid = chargePayments
                            .filter((payment) => payment.share_id === share.id)
                            .reduce((sum, payment) => sum + Number(payment.amount_paid), 0);
                          return total + Math.max(0, Number(share.amount_owed) - paid);
                        }, 0);
                      return (
                        <View key={charge.id} style={styles.dashboardListRow}>
                          <View style={styles.dashboardBillIcon}>
                            <Text style={styles.dashboardBillGlyph}>$</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.dashboardRowTitle}>{charge.title}</Text>
                            <Text style={styles.dashboardRowMeta}>
                              {charge.due_date ? `Due ${charge.due_date}` : 'Household bill'}
                            </Text>
                          </View>
                          <Text style={styles.dashboardBalance}>${balance.toFixed(2)}</Text>
                        </View>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.dashboardPanel}>
                  <View style={styles.dashboardPanelHeader}>
                    <View>
                      <Text style={styles.dashboardPanelTitle}>Your household</Text>
                      <Text style={styles.dashboardPanelSubtitle}>The people who make it home</Text>
                    </View>
                    <Pressable onPress={() => setSection('Household')}>
                      <Text style={styles.dashboardLink}>Manage</Text>
                    </Pressable>
                  </View>
                  {loadingResidents ? (
                    <ActivityIndicator color="#2563EB" />
                  ) : residents.filter((r) => r.status === 'active').length === 0 ? (
                    <Text style={styles.dashboardEmptyText}>No active residents yet. Add people from the Household section.</Text>
                  ) : (
                    <View style={styles.dashboardResidents}>
                      {residents.filter((r) => r.status === 'active').slice(0, 8).map((resident, index) => (
                        <View key={resident.id} style={styles.dashboardResident}>
                          <View style={styles.dashboardAvatar}>
                            <Text style={styles.dashboardAvatarText}>
                              {resident.full_name.trim().charAt(0).toUpperCase()}
                            </Text>
                          </View>
                          <Text style={styles.dashboardResidentName} numberOfLines={1}>
                            {resident.full_name}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </>
            ) : (
              <>
                <View style={styles.welcomeCard}>
                  <View style={styles.welcomeIcon}><Text style={styles.welcomeGlyph}>⌂</Text></View>
                  <Text style={styles.welcomeTitle}>{currentHouseholdName || 'Your household'}</Text>
                  <Text style={styles.welcomeText}>
                    You're signed in as {session.user.email}. This is the shared space for {currentHouseholdName || 'your household'}.
                  </Text>
                  <View style={styles.statusPill}>
                    <View style={styles.statusDot} />
                    <Text style={styles.statusText}>Account connected</Text>
                  </View>
                </View>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Your household at a glance</Text>
                  <Text style={styles.sectionHint}>Ready for setup</Text>
                </View>
                <View style={[styles.emptyCard, wide && styles.emptyCardWide]}>
                  <Text style={styles.emptyTitle}>{currentHouseholdName || 'Household details'}</Text>
                  <Text style={styles.emptyText}>
                    Your household is connected. More shared tools and records will appear here as they become available.
                  </Text>
                </View>
              </>
            )}
          </ScrollView>

          {!wide && (
            <View style={styles.bottomNav}>
              {NAV_ITEMS.map((item) => (
                <Pressable
                  key={item.label}
                  onPress={() => setSection(item.label)}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  style={styles.bottomNavItem}
                >
                  <Text style={[styles.bottomNavSymbol, section === item.label && styles.bottomNavActive]}>
                    {item.symbol}
                  </Text>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    style={[styles.bottomNavLabel, section === item.label && styles.bottomNavActive]}
                  >
                    {item.shortLabel}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>
      {Platform.OS === 'web' && <View pointerEvents="none" />}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3F8FF', gap: 12 },
  loadingText: { color: '#64748B', fontSize: 14 },
  authPage: { flex: 1, backgroundColor: '#F3F8FF' },
  authScroll: { flexGrow: 1, justifyContent: 'center', padding: 22 },
  authLayout: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 28 },
  authLayoutWide: { maxWidth: 980, flexDirection: 'row', alignItems: 'center', gap: 64 },
  brandPanel: { flex: 1, paddingVertical: 12 },
  logoMark: { width: 52, height: 52, borderRadius: 17, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  logoGlyph: { fontSize: 34, color: '#2563EB', fontWeight: '600' },
  brandName: { fontSize: 37, letterSpacing: -1.8, fontWeight: '800', color: '#1E3A8A' },
  brandTagline: { fontSize: 19, lineHeight: 28, color: '#475569', marginTop: 8 },
  brandDescription: { fontSize: 15, lineHeight: 25, color: '#64748B', maxWidth: 350, marginTop: 18 },
  authCard: { flex: 1, backgroundColor: '#FFFFFF', padding: 28, borderRadius: 24, borderWidth: 1, borderColor: '#DBEAFE', maxWidth: 460, width: '100%', alignSelf: 'center' },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 2, color: '#2563EB', marginBottom: 12 },
  authTitle: { fontSize: 29, fontWeight: '800', letterSpacing: -0.8, color: '#1E3A8A' },
  authSubtitle: { color: '#64748B', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 25 },
  fieldLabel: { color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 8, marginTop: 5 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 15, color: '#1E3A8A', backgroundColor: '#FFFFFF', marginBottom: 15, outlineStyle: 'none' as never },
  primaryButton: { minHeight: 49, backgroundColor: '#2563EB', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.65 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', marginTop: 22 },
  switchText: { color: '#64748B', fontSize: 13 },
  switchLink: { color: '#2563EB', fontWeight: '800', fontSize: 13 },
  message: { color: '#A43D38', fontSize: 13, lineHeight: 19, marginBottom: 12 },
  setupNotice: { backgroundColor: '#EFF6FF', borderRadius: 12, padding: 13, marginTop: 22 },
  setupNoticeTitle: { color: '#1D4ED8', fontWeight: '800', fontSize: 12, marginBottom: 5 },
  setupNoticeText: { color: '#475569', fontSize: 12, lineHeight: 18 },
  appPage: { flex: 1, backgroundColor: '#FFFFFF' },
  appLayout: { flex: 1 },
  appLayoutWide: { flexDirection: 'row' },
  sidebar: { width: 250, height: '100%', flexDirection: 'column', overflow: 'hidden', backgroundColor: '#111B34', borderRightWidth: 1, borderRightColor: '#25314B', padding: 22 },
  sidebarBrand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 48 },
  smallLogo: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#263A5B', alignItems: 'center', justifyContent: 'center' },
  smallLogoGlyph: { fontSize: 26, color: '#FFFFFF', fontWeight: '700' },
  sidebarBrandText: { color: '#FFFFFF', fontSize: 24, letterSpacing: -1, fontWeight: '800' },
  navCaption: { fontSize: 10, color: '#8492AB', fontWeight: '800', letterSpacing: 1.6, marginBottom: 15, marginLeft: 9 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 13, paddingHorizontal: 13, borderRadius: 12, marginBottom: 5 },
  navItemActive: { backgroundColor: '#263A5B' },
  navSymbol: { width: 20, textAlign: 'center', color: '#91A0BA', fontSize: 18 },
  navText: { fontSize: 14, color: '#C2CCDE', fontWeight: '600' },
  navTextActive: { color: '#FFFFFF', fontWeight: '800' },
  sidebarBottom: { marginTop: 'auto', paddingTop: 25, borderTopWidth: 1, borderTopColor: '#2A3853' },
  signedInLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 1.2, color: '#8492AB' },
  signedInEmail: { color: '#D1D9E8', fontSize: 12, marginTop: 7, marginBottom: 16 },
  signOutButton: { paddingVertical: 9 },
  signOutText: { color: '#F0A5A5', fontWeight: '700', fontSize: 13 },
  mainPanel: { flex: 1, minWidth: 0, backgroundColor: '#F4F6FA' },
  mobileHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 20, paddingVertical: 15, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E7EBF2' },
  mobileSignOut: { color: '#A14D43', fontSize: 12, fontWeight: '700' },
  mainScroll: { padding: 24, paddingBottom: 40 },
  mainScrollWide: { padding: 42, maxWidth: 1200, width: '100%', alignSelf: 'center' },
  pageTitle: { color: '#17243D', fontSize: 32, fontWeight: '800', letterSpacing: -1.1, lineHeight: 40 },
  pageSubtitle: { color: '#718096', fontSize: 14, lineHeight: 23, marginTop: 8, marginBottom: 28 },
  residentsPanel: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22, borderWidth: 1, borderColor: '#E7EBF2' },
  residentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#F8FAFC', borderRadius: 13, padding: 16, marginTop: 10, borderWidth: 1, borderColor: '#E8EDF4' },
  residentStatus: { color: '#2563EB', backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, fontSize: 11, fontWeight: '800', overflow: 'hidden' },
  welcomeCard: { backgroundColor: '#DBEAFE', borderRadius: 20, padding: 23, borderWidth: 1, borderColor: '#BFDBFE' },
  welcomeIcon: { width: 40, height: 40, backgroundColor: '#BFDBFE', borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  welcomeGlyph: { color: '#2563EB', fontSize: 27 },
  welcomeTitle: { fontSize: 20, fontWeight: '800', color: '#1E3A8A' },
  welcomeText: { color: '#475569', fontSize: 13, lineHeight: 21, marginTop: 9, maxWidth: 600 },
  statusPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#FFFFFF', borderRadius: 30, paddingHorizontal: 11, paddingVertical: 7, marginTop: 18 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#27845D' },
  statusText: { color: '#1D4ED8', fontSize: 11, fontWeight: '800' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 30, marginBottom: 13 },
  sectionTitle: { color: '#1E3A8A', fontSize: 17, fontWeight: '800' },
  sectionHint: { color: '#64748B', fontSize: 11 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 17, borderWidth: 1, borderColor: '#E7EBF2', borderStyle: 'dashed', padding: 24 },
  emptyCardWide: { padding: 28 },
  emptyTitle: { color: '#334155', fontSize: 15, fontWeight: '800' },
  emptyText: { color: '#64748B', fontSize: 13, lineHeight: 21, marginTop: 7, maxWidth: 600 },
  bottomNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: 7, paddingBottom: 7, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E7EBF2' },
  bottomNavItem: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 1, paddingVertical: 4 },
  bottomNavSymbol: { fontSize: 18, color: '#64748B' },
  bottomNavLabel: { fontSize: 9, color: '#64748B', fontWeight: '600', textAlign: 'center', includeFontPadding: false },
  bottomNavActive: { color: '#2563EB', fontWeight: '800' },
  choresPage: { gap: 18 },
  choresHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  choresEyebrow: { color: '#2563EB', fontSize: 10, fontWeight: '800', letterSpacing: 1.7, marginBottom: 8 },
  choresStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 2 },
  choresStatCard: { flexGrow: 1, flexBasis: 140, minWidth: 125, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E7EBF2', padding: 17 },
  choresStatIcon: { color: '#3977D5', fontSize: 20, fontWeight: '800', marginBottom: 9 },
  choresStatValue: { color: '#17243D', fontSize: 25, fontWeight: '800', letterSpacing: -0.5 },
  choresStatLabel: { color: '#718096', fontSize: 11, fontWeight: '600', marginTop: 5 },
  choresFormCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22, borderWidth: 1, borderColor: '#E7EBF2' },
  choresListPanel: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22, borderWidth: 1, borderColor: '#E7EBF2' },
  choresPanelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 17 },
  choresPanelTitle: { color: '#17243D', fontSize: 17, fontWeight: '800' },
  choresPanelSubtitle: { color: '#8490A3', fontSize: 11, lineHeight: 17, marginTop: 5 },
  choresAddIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  choresAddGlyph: { color: '#2563EB', fontSize: 27, fontWeight: '500' },
  choresAssignees: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  choresAssigneeChip: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  choresAssigneeChipActive: { borderColor: '#2563EB', backgroundColor: '#EAF2FF' },
  choresAssigneeText: { color: '#475569', fontSize: 12, fontWeight: '600' },
  choresAssigneeTextActive: { color: '#1D4ED8', fontWeight: '800' },
  choresSubmitButton: { minHeight: 49, backgroundColor: '#2563EB', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  choresFilterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  choresFilterChip: { paddingVertical: 9, paddingHorizontal: 13, borderRadius: 20, borderWidth: 1, borderColor: '#DBEAFE', backgroundColor: '#F3F8FF' },
  choresFilterChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  choresFilterText: { color: '#475569', fontSize: 11, fontWeight: '700' },
  choresFilterTextActive: { color: '#FFFFFF' },
  choresCountPill: { backgroundColor: '#EAF2FF', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20 },
  choresCountText: { color: '#2563EB', fontSize: 10, fontWeight: '800' },
  choresEmpty: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 12 },
  choresEmptyGlyph: { color: '#93B5EB', fontSize: 34, marginBottom: 10 },
  choresEmptyTitle: { color: '#26344B', fontSize: 15, fontWeight: '800' },
  choresTaskCard: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 16, borderTopWidth: 1, borderTopColor: '#EEF1F5' },
  choresTaskMarker: { width: 35, height: 35, borderRadius: 12, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  choresTaskMarkerDone: { backgroundColor: '#E8F6EF' },
  choresTaskMarkerOverdue: { backgroundColor: '#FFF0ED' },
  choresTaskMarkerText: { color: '#2563EB', fontSize: 17, fontWeight: '800' },
  choresTaskContent: { flex: 1, minWidth: 0, gap: 4 },
  choresTaskTitle: { color: '#26344B', fontSize: 13, fontWeight: '800' },
  choresTaskTitleDone: { color: '#8490A3', textDecorationLine: 'line-through' },
  choresTaskDescription: { color: '#718096', fontSize: 11, lineHeight: 17 },
  choresTaskMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4 },
  choresTaskMetaText: { color: '#8490A3', fontSize: 10, fontWeight: '600' },
  choresTaskActions: { alignItems: 'flex-end', gap: 8 },
  choresStatusPill: { backgroundColor: '#FFF4DF', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
  choresCompletedPill: { backgroundColor: '#E8F6EF' },
  choresOverduePill: { backgroundColor: '#FFF0ED' },
  choresStatusText: { color: '#9A6715', fontSize: 9, fontWeight: '800' },
  choresCompletedText: { color: '#27845D' },
  choresOverdueText: { color: '#C04D3F', fontSize: 10, fontWeight: '800' },
  choresActionButton: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: '#F1F5F9' },
  choresActionText: { color: '#2563EB', fontSize: 10, fontWeight: '800' },
  dashboardWelcome: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#17243D', borderRadius: 20, padding: 25, marginBottom: 20 },
  dashboardWelcomeEyebrow: { color: '#9DB8E8', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, marginBottom: 9 },
  dashboardWelcomeTitle: { color: '#FFFFFF', fontSize: 27, fontWeight: '800', letterSpacing: -0.7 },
  dashboardWelcomeText: { color: '#C3CEE0', fontSize: 13, lineHeight: 20, marginTop: 7 },
  dashboardWelcomeIcon: { width: 58, height: 58, borderRadius: 18, backgroundColor: '#263A5B', alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
  dashboardWelcomeGlyph: { color: '#FFFFFF', fontSize: 38 },
  dashboardStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  dashboardStatCard: { width: '48%', flexGrow: 1, minWidth: 125, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E7EBF2', padding: 17 },
  dashboardStatIcon: { color: '#2563EB', fontSize: 19, fontWeight: '800', marginBottom: 10 },
  dashboardStatValue: { color: '#17243D', fontSize: 25, fontWeight: '800', letterSpacing: -0.5 },
  dashboardStatLabel: { color: '#718096', fontSize: 11, fontWeight: '600', marginTop: 5 },
  dashboardQuickActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  dashboardQuickAction: { flex: 1, minWidth: 120, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#F3F8FF', borderWidth: 1, borderColor: '#DBEAFE', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 14 },
  dashboardQuickActionIcon: { color: '#2563EB', fontSize: 17, fontWeight: '800' },
  dashboardQuickActionText: { color: '#1E3A8A', fontSize: 12, fontWeight: '800' },
  dashboardMainGrid: { flexDirection: 'column', gap: 16, marginBottom: 16 },
  dashboardMainGridWide: { flexDirection: 'row', alignItems: 'stretch' },
  dashboardPanel: { backgroundColor: '#FFFFFF', borderRadius: 17, padding: 20, borderWidth: 1, borderColor: '#E7EBF2', marginBottom: 16 },
  dashboardPanelWide: { flex: 1, marginBottom: 0, minWidth: 0 },
  dashboardPanelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 13 },
  dashboardPanelTitle: { color: '#17243D', fontSize: 16, fontWeight: '800' },
  dashboardPanelSubtitle: { color: '#8490A3', fontSize: 11, marginTop: 4 },
  dashboardLink: { color: '#2563EB', fontSize: 12, fontWeight: '800' },
  dashboardEmptyText: { color: '#718096', fontSize: 12, lineHeight: 19, paddingVertical: 12 },
  dashboardListRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#F0F2F6' },
  dashboardTaskIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  dashboardTaskGlyph: { color: '#2563EB', fontSize: 16, fontWeight: '800' },
  dashboardBillIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  dashboardBillGlyph: { color: '#2563EB', fontSize: 17, fontWeight: '800' },
  dashboardRowTitle: { color: '#26344B', fontSize: 12, fontWeight: '800' },
  dashboardRowMeta: { color: '#8490A3', fontSize: 10, marginTop: 4 },
  dashboardPendingPill: { backgroundColor: '#FFF4DF', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
  dashboardPendingText: { color: '#9A6715', fontSize: 9, fontWeight: '800' },
  dashboardOverduePill: { backgroundColor: '#FDECEC', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
dashboardOverdueText: { color: '#B42318', fontSize: 9, fontWeight: '800' },
  dashboardBalance: { color: '#17243D', fontSize: 12, fontWeight: '800' },
  dashboardResidents: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  dashboardResident: { alignItems: 'center', width: 76, gap: 7 },
  dashboardAvatar: { width: 42, height: 42, borderRadius: 15, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  dashboardAvatarText: { color: '#2563EB', fontSize: 17, fontWeight: '800' },
  dashboardResidentName: { color: '#475569', fontSize: 10, fontWeight: '700', textAlign: 'center' },
  moneyPage: { gap: 18 },
  moneyHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  moneyEyebrow: { color: '#2563EB', fontSize: 10, fontWeight: '800', letterSpacing: 1.7, marginBottom: 8 },
  moneyStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 2 },
  moneyStatCard: { flexGrow: 1, flexBasis: 140, minWidth: 125, backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E7EBF2', padding: 17 },
  moneyStatIcon: { color: '#3977D5', fontSize: 20, fontWeight: '800', marginBottom: 9 },
  moneyStatValue: { color: '#17243D', fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  moneyStatLabel: { color: '#718096', fontSize: 11, fontWeight: '600', marginTop: 5 },
  moneyFormCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22, borderWidth: 1, borderColor: '#E7EBF2' },
  moneyBalancesCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 22, borderWidth: 1, borderColor: '#E7EBF2' },
  moneyPanelHeader: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 18 },
  moneyPanelIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  moneyPanelIconText: { color: '#2563EB', fontSize: 23, fontWeight: '800' },
  moneyPanelTitle: { color: '#17243D', fontSize: 17, fontWeight: '800' },
  moneyPanelSubtitle: { color: '#718096', fontSize: 11, lineHeight: 17, marginTop: 4 },
  moneyOptionRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 12, padding: 15, marginTop: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  moneySelectionRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3F8FF', borderRadius: 12, padding: 14, marginTop: 6, borderWidth: 1, borderColor: '#DBEAFE' },
  moneyResidentCard: { backgroundColor: '#F3F8FF', borderRadius: 16, padding: 18, marginTop: 14, borderWidth: 1, borderColor: '#CFE0F8' },
  moneyShareRow: { borderTopWidth: 1, borderTopColor: '#E6EEF9', paddingTop: 12, marginTop: 8, gap: 6 },
});
