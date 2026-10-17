import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './src/lib/supabase';

const NAV_ITEMS = [
  { label: 'Home', symbol: '⌂' },
  { label: 'Chores', symbol: '✓' },
  { label: 'Money', symbol: '$' },
  { label: 'Inventory', symbol: '▤' },
  { label: 'Household', symbol: '♧' },
];

const CONTENT: Record<string, { title: string; description: string }> = {
  Home: {
    title: 'A better way to live together.',
    description: 'Your shared household, organized in one place.',
  },
  Chores: {
    title: 'Chores',
    description: 'Shared responsibilities and task schedules will live here.',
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

export default function App() {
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
  const [householdId, setHouseholdId] = useState<string | null>(null);
  const [householdName, setHouseholdName] = useState('');
  const [currentHouseholdName, setCurrentHouseholdName] = useState('');
  const [loadingHousehold, setLoadingHousehold] = useState(false);
  const [creatingHousehold, setCreatingHousehold] = useState(false);
  const [residents, setResidents] = useState<Array<{ id: string; full_name: string; email: string | null; phone: string | null; status: string }>>([]);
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
  }>>([]);
  const [choreTitle, setChoreTitle] = useState('');
  const [choreDescription, setChoreDescription] = useState('');
  const [choreAssignee, setChoreAssignee] = useState<string | null>(null);
  const [choreDueDate, setChoreDueDate] = useState('');
  const [loadingChores, setLoadingChores] = useState(false);
  const [savingChore, setSavingChore] = useState(false);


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
    let active = true;

    async function loadHousehold() {
      if (!session?.user) {
        setHouseholdId(null);
        setCurrentHouseholdName('');
        setLoadingHousehold(false);
        return;
      }

      setLoadingHousehold(true);
      const { data, error } = await supabase
        .from('household_members')
        .select('household_id')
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
      }

      setLoadingHousehold(false);
    }

    void loadHousehold();
    return () => {
      active = false;
    };
  }, [session?.user.id]);

  async function loadResidents() {
    if (!householdId) return;
    setLoadingResidents(true);
    setMessage('');
    const { data, error } = await supabase
      .from('household_residents')
      .select('id, full_name, email, phone, status')
      .eq('household_id', householdId)
      .order('created_at', { ascending: true });

    if (error) {
      setMessage(error.message);
    } else {
      setResidents(data ?? []);
    }
    setLoadingResidents(false);
  }

  useEffect(() => {
    if (householdId && (section === 'Household' || section === 'Chores')) {
      void loadResidents();
    }
    if (section === 'Chores' && householdId) {
      void loadChores();
    }
  }, [section, householdId]);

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
      .select('id, title, description, assigned_resident_id, due_date, status')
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
    });

    if (error) {
      setMessage(error.message);
    } else {
      setChoreTitle('');
      setChoreDescription('');
      setChoreAssignee(null);
      setChoreDueDate('');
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
        <ActivityIndicator size="large" color="#24745E" />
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
        <ActivityIndicator size="large" color="#24745E" />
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
            <Pressable onPress={signOut} style={{ alignItems: 'center', padding: 16 }}>
              <Text style={styles.switchLink}>Sign out</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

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
            <Text style={styles.navCaption}>YOUR SPACE</Text>
            {NAV_ITEMS.map((item) => (
              <Pressable key={item.label} onPress={() => setSection(item.label)}
                style={[styles.navItem, section === item.label && styles.navItemActive]}>
                <Text style={[styles.navSymbol, section === item.label && styles.navTextActive]}>{item.symbol}</Text>
                <Text style={[styles.navText, section === item.label && styles.navTextActive]}>{item.label}</Text>
              </Pressable>
            ))}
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

          <ScrollView contentContainerStyle={[styles.mainScroll, wide && styles.mainScrollWide]}>
            <Text style={styles.eyebrow}>YOUR SHARED SPACE</Text>
            <Text style={styles.pageTitle}>{current.title}</Text>
            <Text style={styles.pageSubtitle}>{current.description}</Text>

            {section === 'Household' ? (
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
                  placeholderTextColor="#87958D"
                  autoCapitalize="words"
                />

                <Text style={styles.fieldLabel}>Email (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={residentEmail}
                  onChangeText={setResidentEmail}
                  placeholder="name@example.com"
                  placeholderTextColor="#87958D"
                  keyboardType="email-address"
                  autoCapitalize="none"
                />

                <Text style={styles.fieldLabel}>Phone (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={residentPhone}
                  onChangeText={setResidentPhone}
                  placeholder="Phone number"
                  placeholderTextColor="#87958D"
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
                  <ActivityIndicator color="#24745E" />
                ) : residents.filter((resident) => resident.status !== 'left').length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>No current residents</Text>
                    <Text style={styles.emptyText}>Add someone above to get your household list started.</Text>
                  </View>
                ) : residents.filter((resident) => resident.status !== 'left').map((resident) => (
                  <View key={resident.id} style={styles.residentRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.emptyTitle}>{resident.full_name}</Text>
                      {resident.email ? <Text style={styles.emptyText}>{resident.email}</Text> : null}
                      {resident.phone ? <Text style={styles.emptyText}>{resident.phone}</Text> : null}
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 8 }}>
                      <Text style={styles.residentStatus}>{resident.status}</Text>
                      <Pressable onPress={() => startEditingResident(resident)} style={{ padding: 8 }}>
                        <Text style={styles.switchLink}>Edit</Text>
                      </Pressable>
                      <Pressable onPress={() => void toggleResidentStatus(resident)} style={{ padding: 8 }}>
                        <Text style={{ color: '#A14D43', fontSize: 12, fontWeight: '700' }}>Mark as left</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}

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
            ) : section === 'Chores' ? (
              <View style={styles.residentsPanel}>
                <Text style={styles.sectionTitle}>Household chores</Text>
                <Text style={styles.emptyText}>
                  Create tasks, assign residents, and track what has been completed.
                </Text>

                <Text style={styles.fieldLabel}>Chore title *</Text>
                <TextInput
                  style={styles.input}
                  value={choreTitle}
                  onChangeText={setChoreTitle}
                  placeholder="e.g. Clean the bathroom"
                  placeholderTextColor="#87958D"
                />

                <Text style={styles.fieldLabel}>Description (optional)</Text>
                <TextInput
                  style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
                  value={choreDescription}
                  onChangeText={setChoreDescription}
                  placeholder="Add any instructions"
                  placeholderTextColor="#87958D"
                  multiline
                />

                <Text style={styles.fieldLabel}>Due date (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={choreDueDate}
                  onChangeText={setChoreDueDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#87958D"
                  autoCapitalize="none"
                />

                <Text style={styles.fieldLabel}>Assign to (optional)</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  <Pressable
                    onPress={() => setChoreAssignee(null)}
                    style={{
                      paddingVertical: 9,
                      paddingHorizontal: 12,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: choreAssignee === null ? '#24745E' : '#DCE5DF',
                      backgroundColor: choreAssignee === null ? '#E6F2EB' : '#FFFFFF',
                    }}
                  >
                    <Text style={{ color: '#244B3D', fontWeight: '600' }}>Unassigned</Text>
                  </Pressable>

                  {residents
                    .filter((resident) => resident.status === 'active')
                    .map((resident) => (
                      <Pressable
                        key={resident.id}
                        onPress={() => setChoreAssignee(resident.id)}
                        style={{
                          paddingVertical: 9,
                          paddingHorizontal: 12,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: choreAssignee === resident.id ? '#24745E' : '#DCE5DF',
                          backgroundColor: choreAssignee === resident.id ? '#E6F2EB' : '#FFFFFF',
                        }}
                      >
                        <Text style={{ color: '#244B3D', fontWeight: '600' }}>
                          {resident.full_name}
                        </Text>
                      </Pressable>
                    ))}
                </View>

                {message ? <Text style={styles.message}>{message}</Text> : null}

                <Pressable
                  onPress={() => void createChore()}
                  disabled={savingChore}
                  style={[styles.primaryButton, savingChore && styles.disabled]}
                >
                  {savingChore
                    ? <ActivityIndicator color="#FFFFFF" />
                    : <Text style={styles.primaryButtonText}>Add chore</Text>}
                </Pressable>

                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Chore list</Text>
                  <Text style={styles.sectionHint}>
                    {chores.filter((chore) => chore.status === 'pending').length} pending
                  </Text>
                </View>

                {loadingChores ? (
                  <ActivityIndicator color="#24745E" />
                ) : chores.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>No chores yet</Text>
                    <Text style={styles.emptyText}>
                      Add your first chore using the form above.
                    </Text>
                  </View>
                ) : chores.map((chore) => {
                  const assignee = residents.find(
                    (resident) => resident.id === chore.assigned_resident_id
                  );

                  return (
                    <View key={chore.id} style={styles.residentRow}>
                      <View style={{ flex: 1, gap: 5 }}>
                        <Text
                          style={[
                            styles.emptyTitle,
                            chore.status === 'completed' && {
                              textDecorationLine: 'line-through',
                              color: '#87958D',
                            },
                          ]}
                        >
                          {chore.title}
                        </Text>
                        {chore.description ? (
                          <Text style={styles.emptyText}>{chore.description}</Text>
                        ) : null}
                        <Text style={styles.emptyText}>
                          Assigned to: {assignee?.full_name || 'Unassigned'}
                        </Text>
                        {chore.due_date ? (
                          <Text style={styles.emptyText}>Due: {chore.due_date}</Text>
                        ) : null}
                        <Text style={styles.residentStatus}>
                          {chore.status === 'completed' ? 'Completed' : 'Pending'}
                        </Text>
                      </View>

                      <Pressable
                        onPress={() => void toggleChoreStatus(chore)}
                        style={{ padding: 8 }}
                      >
                        <Text style={styles.switchLink}>
                          {chore.status === 'completed' ? 'Reopen' : 'Complete'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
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
                Your household is connected. We can add residents, chores, announcements, and shared records here next.
              </Text>
            </View>
            </>
            )}
          </ScrollView>

          {!wide && (
            <View style={styles.bottomNav}>
              {NAV_ITEMS.map((item) => (
                <Pressable key={item.label} onPress={() => setSection(item.label)}
                  style={styles.bottomNavItem}>
                  <Text style={[styles.bottomNavSymbol, section === item.label && styles.bottomNavActive]}>
                    {item.symbol}
                  </Text>
                  <Text style={[styles.bottomNavLabel, section === item.label && styles.bottomNavActive]}>
                    {item.label}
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

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6F8F6', gap: 12 },
  loadingText: { color: '#5C6D66', fontSize: 14 },
  authPage: { flex: 1, backgroundColor: '#F6F8F6' },
  authScroll: { flexGrow: 1, justifyContent: 'center', padding: 22 },
  authLayout: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: 28 },
  authLayoutWide: { maxWidth: 980, flexDirection: 'row', alignItems: 'center', gap: 64 },
  brandPanel: { flex: 1, paddingVertical: 12 },
  logoMark: { width: 52, height: 52, borderRadius: 17, backgroundColor: '#DDEFE7', alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  logoGlyph: { fontSize: 34, color: '#24745E', fontWeight: '600' },
  brandName: { fontSize: 37, letterSpacing: -1.8, fontWeight: '800', color: '#193B30' },
  brandTagline: { fontSize: 19, lineHeight: 28, color: '#3C6153', marginTop: 8 },
  brandDescription: { fontSize: 15, lineHeight: 25, color: '#697B73', maxWidth: 350, marginTop: 18 },
  authCard: { flex: 1, backgroundColor: '#FFFFFF', padding: 28, borderRadius: 24, borderWidth: 1, borderColor: '#E7ECE8', maxWidth: 460, width: '100%', alignSelf: 'center' },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 2, color: '#46866F', marginBottom: 12 },
  authTitle: { fontSize: 29, fontWeight: '800', letterSpacing: -0.8, color: '#203B31' },
  authSubtitle: { color: '#718078', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 25 },
  fieldLabel: { color: '#30493E', fontSize: 13, fontWeight: '700', marginBottom: 8, marginTop: 5 },
  input: { borderWidth: 1, borderColor: '#DDE5DF', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 15, color: '#203B31', backgroundColor: '#FCFDFC', marginBottom: 15, outlineStyle: 'none' as never },
  primaryButton: { minHeight: 49, backgroundColor: '#24745E', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.65 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', marginTop: 22 },
  switchText: { color: '#738078', fontSize: 13 },
  switchLink: { color: '#24745E', fontWeight: '800', fontSize: 13 },
  message: { color: '#A43D38', fontSize: 13, lineHeight: 19, marginBottom: 12 },
  setupNotice: { backgroundColor: '#F0F6F2', borderRadius: 12, padding: 13, marginTop: 22 },
  setupNoticeTitle: { color: '#2A5E4A', fontWeight: '800', fontSize: 12, marginBottom: 5 },
  setupNoticeText: { color: '#587165', fontSize: 12, lineHeight: 18 },
  appPage: { flex: 1, backgroundColor: '#F6F8F6' },
  appLayout: { flex: 1 },
  appLayoutWide: { flexDirection: 'row' },
  sidebar: { width: 238, backgroundColor: '#FFFFFF', borderRightWidth: 1, borderRightColor: '#E7ECE8', padding: 22 },
  sidebarBrand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 45 },
  smallLogo: { width: 35, height: 35, borderRadius: 11, backgroundColor: '#DDEFE7', alignItems: 'center', justifyContent: 'center' },
  smallLogoGlyph: { fontSize: 25, color: '#24745E', fontWeight: '700' },
  sidebarBrandText: { color: '#193B30', fontSize: 23, letterSpacing: -1, fontWeight: '800' },
  navCaption: { fontSize: 10, color: '#8B9992', fontWeight: '800', letterSpacing: 1.5, marginBottom: 13, marginLeft: 9 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 11, marginBottom: 4 },
  navItemActive: { backgroundColor: '#E8F4EE' },
  navSymbol: { width: 20, textAlign: 'center', color: '#718078', fontSize: 18 },
  navText: { fontSize: 14, color: '#607168', fontWeight: '600' },
  navTextActive: { color: '#24745E', fontWeight: '800' },
  sidebarBottom: { marginTop: 'auto', paddingTop: 25, borderTopWidth: 1, borderTopColor: '#E7ECE8' },
  signedInLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 1.2, color: '#87958D' },
  signedInEmail: { color: '#314A3F', fontSize: 12, marginTop: 7, marginBottom: 16 },
  signOutButton: { paddingVertical: 9 },
  signOutText: { color: '#A14D43', fontWeight: '700', fontSize: 13 },
  mainPanel: { flex: 1, minWidth: 0 },
  mobileHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 18, paddingVertical: 13, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E7ECE8' },
  mobileSignOut: { color: '#A14D43', fontSize: 12, fontWeight: '700' },
  mainScroll: { padding: 22, paddingBottom: 35 },
  mainScrollWide: { padding: 42, maxWidth: 1100, width: '100%', alignSelf: 'center' },
  pageTitle: { color: '#203B31', fontSize: 31, fontWeight: '800', letterSpacing: -1, lineHeight: 38 },
  pageSubtitle: { color: '#718078', fontSize: 14, lineHeight: 22, marginTop: 7, marginBottom: 25 },
  residentsPanel: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20, borderWidth: 1, borderColor: '#E7ECE8' },
  residentRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#F8FAF8', borderRadius: 12, padding: 15, marginTop: 10, borderWidth: 1, borderColor: '#E7ECE8' },
  residentStatus: { color: '#24745E', backgroundColor: '#E6F2EB', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, fontSize: 11, fontWeight: '800', overflow: 'hidden' },
  welcomeCard: { backgroundColor: '#E6F2EB', borderRadius: 20, padding: 23, borderWidth: 1, borderColor: '#D6E8DD' },
  welcomeIcon: { width: 40, height: 40, backgroundColor: '#D0E7DA', borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 15 },
  welcomeGlyph: { color: '#24745E', fontSize: 27 },
  welcomeTitle: { fontSize: 20, fontWeight: '800', color: '#234638' },
  welcomeText: { color: '#567164', fontSize: 13, lineHeight: 21, marginTop: 9, maxWidth: 600 },
  statusPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#FFFFFF', borderRadius: 30, paddingHorizontal: 11, paddingVertical: 7, marginTop: 18 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#27845D' },
  statusText: { color: '#37634F', fontSize: 11, fontWeight: '800' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 30, marginBottom: 13 },
  sectionTitle: { color: '#263F34', fontSize: 17, fontWeight: '800' },
  sectionHint: { color: '#839087', fontSize: 11 },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E7ECE8', borderStyle: 'dashed', padding: 22 },
  emptyCardWide: { padding: 28 },
  emptyTitle: { color: '#334C40', fontSize: 15, fontWeight: '800' },
  emptyText: { color: '#7A8981', fontSize: 13, lineHeight: 21, marginTop: 7, maxWidth: 600 },
  bottomNav: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 9, paddingBottom: Platform.OS === 'ios' ? 18 : 9, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E7ECE8' },
  bottomNavItem: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 4 },
  bottomNavSymbol: { fontSize: 19, color: '#829087' },
  bottomNavLabel: { fontSize: 10, color: '#829087', fontWeight: '600' },
  bottomNavActive: { color: '#24745E', fontWeight: '800' },
});
