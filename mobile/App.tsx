import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, BackHandler, Image, KeyboardAvoidingView, LayoutAnimation, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { randomUUID } from 'expo-crypto';
import { StatusBar } from 'expo-status-bar';
import { AnimatedSplashScreen } from './AnimatedSplashScreen';
import { ApiError, ApiUnavailable, defaultBranding, logoUrl, profilePhotoUrl, request, type Branding, type Child, type Examination, type User } from './api';
import { BrandImage, Button, Card, Choices, DatePickerField, EmptyState, Field, FieldGrid, FormActions, Icon, palette, PanelTitle, SectionHeader, styles, Tag, today, type IconName } from './ui';
import { Records, resourceIcons, resources, type Resource } from './Records';
import { Dashboard, Profile, Reports, type Shortcut } from './Overview';
import { Growth, Immunizations } from './ChildDetails';
import { LoginScreen } from './LoginScreen';
import { MonthlyReport } from './MonthlyReport';
import { MasterData } from './MasterData';
import { initFallbackConfig, pendingExaminationCount, prepareFallback, savePendingExamination, syncPendingExaminations } from './fallbackStorage';

const sessionKey = 'posyandu.session';

// Tahan native splash screen sampai splash animasi React Native siap dirender.
void SplashScreen.preventAutoHideAsync().catch(() => {});
const roles = { admin: 'Admin', kader: 'Kader', bidan: 'Bidan', user: 'Orang tua / wali' };
const navigation: { page: Page; label: string; icon: IconName }[] = [
  { page: 'home', label: 'Beranda', icon: 'home-outline' },
  { page: 'balita', label: 'Data', icon: 'people-outline' },
  { page: 'laporan', label: 'Laporan', icon: 'bar-chart-outline' },
  { page: 'profil', label: 'Akun', icon: 'person-circle-outline' },
];

type Page = 'home' | 'profil' | 'laporan' | 'master' | Resource;
type ChildTab = 'pemeriksaan' | 'imunisasi' | 'pertumbuhan';
type ScheduleNotification = {
  id: number;
  tanggal: string;
  jam: string;
  kegiatan: string;
  lokasi: string | null;
  keterangan: string | null;
};

function AppContent() {
  const [session, setSession] = useState<{ token: string; user: User } | null>(null);
  const [ready, setReady] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);
  const [branding, setBranding] = useState(defaultBranding);
  const [busy, setBusy] = useState(false);
  const requestInProgress = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrollToTop = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: false }), []);
  const { width } = useWindowDimensions();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [children, setChildren] = useState<Child[]>([]);
  const [child, setChild] = useState<Child | null>(null);
  const [page, setPage] = useState<Page>('home');
  const [tab, setTab] = useState<ChildTab>('pemeriksaan');
  const [history, setHistory] = useState<Examination[]>([]);
  const [pendingExams, setPendingExams] = useState(0);
  const [editing, setEditing] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [head, setHead] = useState('');
  const [notes, setNotes] = useState('');
  const [notifications, setNotifications] = useState<ScheduleNotification[]>([]);
  const [seenNotificationIds, setSeenNotificationIds] = useState<number[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const canManageExams = session?.user.role === 'admin' || session?.user.role === 'kader';
  const narrow = width < 360;
  const unreadCount = notifications.filter((item) => !seenNotificationIds.includes(item.id)).length;

  function navigate(next: Page) {
    if (page === next && child === null) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setChild(null);
    setTab('pemeriksaan');
    setEditing(false);
    setError('');
    setNotice('');
    setPage(next);
  }

  useEffect(() => {
    let mounted = true;
    void request<Branding>('branding').then((value) => {
      if (mounted) setBranding(value);
    }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    scrollToTop();
  }, [page, child?.id, tab, scrollToTop]);

  function back() {
    setError('');
    setNotice('');
    if (editing) {
      setEditing(false);
    } else if (child) {
      setChild(null);
      setTab('pemeriksaan');
    } else {
      setPage('home');
    }
  }

  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!session || (page === 'home' && !child)) return false;
      if (!busy) back();
      return true;
    });
    return () => listener.remove();
  }, [session, page, child, editing, busy]);

  async function loadNotifications(token: string) {
    try {
      const data = await request<{ jadwal_berikutnya: ScheduleNotification[] }>('dashboard', token);
      setNotifications(data.jadwal_berikutnya ?? []);
    } catch {
      // Abaikan kegagalan sinkronisasi notifikasi agar sesi utama tetap berjalan.
    }
  }

  async function openSession(token: string, user: User) {
    const data = await request<{ balita: Child[] }>('balita', token);
    setChildren(data.balita);
    setSession({ token, user });
    if (user.role !== 'user') {
      setPendingExams(pendingExaminationCount(user.id));
      void prepareFallback(user.id, token).catch(() => {});
    }
    void loadNotifications(token);
  }

  useEffect(() => {
    async function restore() {
      await initFallbackConfig();
      try {
        const token = await SecureStore.getItemAsync(sessionKey);
        if (token) {
          const { user } = await request<{ user: User }>('me', token);
          await openSession(token, user);
        }
      } catch (failure) {
        if (failure instanceof ApiError && failure.status === 401) {
          await SecureStore.deleteItemAsync(sessionKey);
        }
        setError(failure instanceof Error ? failure.message : 'Sesi gagal dimuat.');
      } finally {
        setReady(true);
      }
    }
    void restore();
  }, []);

  async function run(action: () => Promise<void>) {
    if (requestInProgress.current) return;
    requestInProgress.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (failure) {
      if (session && failure instanceof ApiError && failure.status === 401) {
        await SecureStore.deleteItemAsync(sessionKey);
        setChild(null);
        setSession(null);
        setPage('home');
        setEditing(false);
      }
      setError(failure instanceof Error ? failure.message : 'Operasi gagal.');
    } finally {
      requestInProgress.current = false;
      setBusy(false);
    }
  }

  async function login() {
    const result = await request<{ token: string; user: User }>('login', undefined, { username, password });
    await SecureStore.setItemAsync(sessionKey, result.token);
    await openSession(result.token, result.user);
    setPassword('');
  }

  async function loadHistory(selected: Child, token: string) {
    const data = await request<{ pemeriksaan: Examination[] }>(`balita/${selected.id}/pemeriksaan`, token);
    setHistory(data.pemeriksaan);
    setChild(selected);
  }

  async function clearSession(message = '') {
    await SecureStore.deleteItemAsync(sessionKey);
    setSession(null);
    setPendingExams(0);
    setChildren([]);
    setChild(null);
    setNotifications([]);
    setSeenNotificationIds([]);
    setNotificationsOpen(false);
    setPage('home');
    setEditing(false);
    setNotice(message);
  }

  function removeExamination(exam: Examination) {
    if (!child || !session) return;
    Alert.alert('Hapus pemeriksaan?', exam.tanggal_periksa, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => void run(async () => {
        await request(`balita/${child.id}/pemeriksaan/${exam.id}`, session.token, undefined, 'DELETE');
        setHistory((items) => items.filter(({ id }) => id !== exam.id));
        setNotice('Pemeriksaan dihapus.');
      }) },
    ]);
  }

  async function save() {
    if (!session || !child) return;
    const payload = {
      request_id: requestId,
      tanggal_periksa: date.trim(),
      berat_badan: weight.trim().replace(',', '.'),
      tinggi_badan: height.trim().replace(',', '.'),
      lingkar_kepala: head.trim() ? head.trim().replace(',', '.') : null,
      catatan: notes,
    };
    try {
      await request(`balita/${child.id}/pemeriksaan`, session.token, payload);
    } catch (error) {
      if (!(error instanceof ApiUnavailable)) throw error;
      const value = payload.tanggal_periksa;
      const parsed = new Date(value + 'T00:00:00Z');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(parsed.getTime())
        || parsed.toISOString().slice(0, 10) !== value || value < child.tanggal_lahir || value > today()) {
        throw new Error('Tanggal pemeriksaan harus berada antara tanggal lahir dan hari ini.');
      }
      const backedUp = await savePendingExamination(session.user.id, session.token, { childId: child.id, payload });
      setPendingExams(pendingExaminationCount(session.user.id));
      setEditing(false);
      setNotice(backedUp
        ? 'Tersimpan sementara di HP dan cadangan Google. Menunggu sinkronisasi.'
        : 'Tersimpan sementara di HP. Menunggu sinkronisasi.');
      return;
    }
    setEditing(false);
    setNotice('Pemeriksaan tersimpan.');
    try {
      await loadHistory(child, session.token);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) throw failure;
      setError('Riwayat belum dapat dimuat ulang. Ketuk Perbarui riwayat.');
    }
  }

  async function syncExams() {
    if (!session) return;
    const { synced, remaining, firstError } = await syncPendingExaminations(session.user.id, session.token);
    setPendingExams(remaining);
    if (synced) setNotice(`${synced} pemeriksaan berhasil disinkronkan.`);
    else if (!remaining && !firstError) setNotice('Tidak ada pemeriksaan yang menunggu sinkronisasi.');
    if (firstError) setError(firstError.message);
    if (child && synced && !firstError) await loadHistory(child, session.token);
  }

  const shortcuts: Shortcut[] = [
    { label: session?.user.role === 'user' ? 'Anak terhubung' : 'Data balita', icon: 'folder-open-outline', tone: 'teal', onPress: () => navigate('balita') },
  ];
  if (session && session.user.role !== 'user') {
    shortcuts.push({ label: 'Data ibu hamil', icon: 'heart-outline', tone: 'rose', onPress: () => navigate('ibu-hamil') });
  }
  if (session?.user.role === 'admin') {
    shortcuts.push({ label: 'Jenis imunisasi', icon: 'shield-checkmark-outline', tone: 'amber', onPress: () => navigate('jenis-imunisasi') });
  }
  shortcuts.push({ label: 'Tumbuh kembang', icon: 'bar-chart-outline', tone: 'blue', onPress: () => navigate('laporan') });
  if (session?.user.role === 'admin') {
    shortcuts.push({ label: 'Master wilayah', icon: 'map-outline', tone: 'teal', onPress: () => navigate('master') });
    shortcuts.push({ label: 'Akun pengguna', icon: 'people-circle-outline', tone: 'violet', onPress: () => navigate('pengguna') });
  }
  shortcuts.push({ label: 'Jadwal kegiatan', icon: 'calendar-outline', tone: 'orange', onPress: () => navigate('jadwal') });
  const showBack = !!session && (!!child || page !== 'home');
  const logo = logoUrl(branding.logo_version);
  const activeTab = page === 'jadwal' ? 'home' : page === 'ibu-hamil' || page === 'jenis-imunisasi' || page === 'pengguna' || page === 'master'
    ? 'balita' : page;
  const feedback = <>
    {!!notice && <View style={[layout.feedback, layout.success]}><Icon name="checkmark-circle-outline" size={19} />
      <Text accessibilityLiveRegion="polite" style={styles.link}>{notice}</Text></View>}
    {!!error && <View style={[layout.feedback, layout.failure]}><Icon name="alert-circle-outline" size={19} color={palette.danger} />
      <Text accessibilityLiveRegion="polite" style={[styles.error, layout.message]}>{error}</Text></View>}
  </>;
  return (
    <View style={layout.root} onLayout={() => { void SplashScreen.hideAsync().catch(() => {}); }}>
    <SafeAreaView style={[styles.page, !session && layout.loginPage]}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={layout.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {!!session && <View style={layout.header}>
        <View style={[layout.headerInner, narrow && layout.narrow]}>
          {showBack && <Pressable accessibilityRole="button" accessibilityLabel="Kembali" disabled={busy} onPress={back} style={layout.headerIcon}>
            <Icon name="arrow-back-outline" />
          </Pressable>}
          {!showBack && <View style={layout.mark}><BrandImage uri={logo} size={36}
            fallback={<Image accessible={false} source={require('./assets/posyandu-logo.png')} resizeMode="contain" style={{ width: 36, height: 36, borderRadius: 8 }} />} /></View>}
          <Text accessibilityRole="header" style={layout.brand}>{branding.app_name}</Text>
          {busy && <ActivityIndicator accessibilityLabel="Memuat" color={palette.green} />}
          {!!session && <Pressable accessibilityRole="button"
            accessibilityLabel={unreadCount ? `Notifikasi, ${unreadCount} belum dibaca` : 'Notifikasi'}
            disabled={busy}
            onPress={() => {
              setNotificationsOpen(true);
              void loadNotifications(session.token);
            }}
            style={layout.notifyIcon}>
            <Icon name={unreadCount ? 'notifications' : 'notifications-outline'} size={22} color={palette.green} />
            {unreadCount > 0 && <View style={layout.badge}>
              <Text style={layout.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
            </View>}
          </Pressable>}
          {!!session && page !== 'profil' && <Pressable accessibilityRole="button" accessibilityLabel="Buka akun"
            disabled={busy} onPress={() => navigate('profil')} style={layout.accountIcon}>
            <BrandImage uri={profilePhotoUrl(session.user.photo_version ?? null)} token={session.token} size={31} cover
              fallback={<Icon name="person-circle" size={31} color={palette.green} />} />
          </Pressable>}
        </View>
      </View>}
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={session ? [styles.content, narrow && layout.narrow] : layout.loginContent}>
        {!!session && feedback}
        {!session ? (
          <LoginScreen branding={branding} logo={logo} username={username} password={password} busy={busy} onUsername={setUsername}
            onPassword={setPassword} onSubmit={() => void run(login)} feedback={feedback} />
        ) : !child && page === 'home' ? (
          <Dashboard token={session.token} busy={busy} run={run} user={session.user} roleLabel={roles[session.user.role]}
            shortcuts={shortcuts} onSchedule={() => navigate('jadwal')} childrenList={children} />
        ) : !child && page === 'master' ? (
          <>
            <SectionHeader compact icon="map-outline" title="Master Wilayah & Data" subtitle="Kelola wilayah, Puskesmas, desa binaan, Posyandu, dan penugasan petugas." />
            <MasterData token={session.token} busy={busy} run={run} />
          </>
        ) : !child && page === 'laporan' ? (
          <>
            {canManageExams && <MonthlyReport token={session.token} busy={busy} run={run} branding={branding} user={session.user} />}
            <Reports children={children} busy={busy} onOpen={(item) => void run(async () => {
              await loadHistory(item, session.token);
              setTab('pertumbuhan');
            })} />
          </>
        ) : !child && page !== 'home' && page !== 'laporan' && page !== 'master' ? (
          <>
            <SectionHeader compact={page !== 'profil' && page !== 'jadwal'} icon={page === 'profil' ? 'person-circle-outline' : resourceIcons[page]}
              title={page === 'profil' ? 'Akun saya' : page === 'balita' && session.user.role === 'user' ? 'Anak terhubung' : resources[page].title} />
            {page === 'profil' ? <Profile token={session.token} busy={busy} run={run}
              manageBranding={session.user.role === 'admin'} branding={branding} onBrandingChange={setBranding}
              userId={session.user.id}
              canManageBackup={session.user.role !== 'user'}
              pendingExams={pendingExams}
              onSyncExams={syncExams}
              onPhotoChange={(photo_version) => setSession((current) => current && { ...current, user: { ...current.user, photo_version } })}
              signedOut={() => clearSession('Kata sandi diubah. Silakan masuk kembali.')}
              onLogout={() => void run(async () => {
                await request('logout', session.token, {});
                await clearSession();
              })} />
              : <Records key={page} name={page} role={session.user.role} token={session.token} busy={busy} run={run}
                children={children} assignments={session.user.penugasan} onViewChange={scrollToTop} onChildrenChanged={setChildren} onChild={(item) => {
                  setTab('pemeriksaan');
                  void run(async () => {
                    try {
                      await loadHistory(item, session.token);
                    } catch (error) {
                      if (!(error instanceof ApiUnavailable) || session.user.role === 'user') throw error;
                      setChild(item);
                      setHistory([]);
                      setNotice('Riwayat belum tersedia. Pemeriksaan baru dapat disimpan sementara.');
                    }
                  });
                }} />}
          </>
        ) : child ? (
          <>
            <SectionHeader icon="person-outline" title={child.nama} subtitle={`Lahir ${child.tanggal_lahir}`} />
            {!editing && <Card><Choices label="Data anak" value={tab} disabled={busy} options={[
              { value: 'pemeriksaan', label: 'Pemeriksaan' }, { value: 'imunisasi', label: 'Imunisasi' },
              { value: 'pertumbuhan', label: 'Pertumbuhan' },
            ]} onChange={(value) => {
              setError('');
              setNotice('');
              setTab(value as ChildTab);
            }} /></Card>}
            {tab === 'imunisasi' && <Immunizations child={child} token={session.token} busy={busy} run={run}
              editable={canManageExams} onEdit={scrollToTop} />}
            {tab === 'pertumbuhan' && <Growth child={child} token={session.token} busy={busy} run={run} canExport={session.user.role !== 'user'} />}
            {tab === 'pemeriksaan' && (editing ? (
              <Card>
                <PanelTitle icon="clipboard-outline" title="Pemeriksaan baru" />
                <FieldGrid>{[
                  <DatePickerField key="tanggal" label="Tanggal pemeriksaan" value={date} onChange={setDate} disabled={busy} />,
                  ...[
                    { label: 'Berat badan (kg)', value: weight, change: setWeight, decimal: true },
                    { label: 'Tinggi badan (cm)', value: height, change: setHeight, decimal: true },
                    { label: 'Lingkar kepala (cm, opsional)', value: head, change: setHead, decimal: true },
                    { label: 'Catatan (opsional)', value: notes, change: setNotes },
                  ].map((field) => (
                    <Field key={field.label} label={field.label} value={field.value}
                      onChangeText={field.change} keyboardType={field.decimal ? 'decimal-pad' : 'default'} editable={!busy} />
                  )),
                ]}</FieldGrid>
                <FormActions>
                  <Button label="Simpan pemeriksaan" icon="checkmark-outline" disabled={busy} onPress={() => void run(save)} />
                  <Button label="Batal" secondary disabled={busy} onPress={() => { setEditing(false); setError(''); }} />
                </FormActions>
              </Card>
            ) : (
              <>
                <Card>
                  <PanelTitle icon="clipboard-outline" title="Riwayat pemeriksaan"
                    description={`${history.length} pemeriksaan tercatat`} />
                  <View style={styles.row}>
                    {session.user.role !== 'user' && <Button label="Catat pemeriksaan" icon="add-outline" disabled={busy} onPress={() => {
                      setRequestId(randomUUID());
                      setDate(today());
                      setWeight('');
                      setHeight('');
                      setHead('');
                      setNotes('');
                      setNotice('');
                      setError('');
                      setEditing(true);
                      scrollToTop();
                    }} />}
                    <Button label="Muat ulang" icon="refresh-outline" secondary disabled={busy} onPress={() => void run(() => loadHistory(child, session.token))} />
                  </View>
                </Card>
                {history.length === 0 && <EmptyState icon="clipboard-outline" title="Belum ada pemeriksaan." />}
                {history.map((item) => (
                  <View key={item.id} style={styles.card}>
                    <PanelTitle icon="calendar-outline" title={item.tanggal_periksa} />
                    <View style={styles.row}>
                      <Tag text={`Berat ${item.berat_badan} kg`} />
                      <Tag text={`Tinggi ${item.tinggi_badan} cm`} />
                      {item.lingkar_kepala != null && <Tag text={`Lingkar kepala ${item.lingkar_kepala} cm`} />}
                    </View>
                    {item.status_gizi && <Tag text={`Skrining awal · ${item.status_gizi}`} tone={item.status_gizi === 'Normal' ? 'neutral' : 'gold'} />}
                    {!!item.catatan && <Text style={styles.muted}>{item.catatan}</Text>}
                    {canManageExams && <Button label="Hapus pemeriksaan" icon="trash-outline" danger disabled={busy} onPress={() => removeExamination(item)} />}
                  </View>
                ))}
              </>
            ))}
          </>
        ) : null}
      </ScrollView>
      {!!session && !editing && !child && <View style={layout.footer}>
        <View style={layout.footerInner} accessibilityRole="tablist">
          {navigation.map((item) => {
            const active = activeTab === item.page;
            return <Pressable key={item.page} accessibilityRole="tab" accessibilityLabel={item.label}
              accessibilityState={{ selected: active, disabled: busy }} disabled={busy} onPress={() => navigate(item.page)}
              style={({ pressed }) => [layout.navItem, active && layout.activeNav, pressed && layout.navPressed]}>
              <View style={layout.navIcon}>
                <Icon name={item.icon} size={20} color={active ? palette.green : palette.muted} />
              </View>
              {active && <Text style={layout.activeLabel} numberOfLines={1}>{item.label}</Text>}
            </Pressable>;
          })}
        </View>
      </View>}
      </KeyboardAvoidingView>
      <Modal transparent visible={notificationsOpen} animationType="fade" onRequestClose={() => setNotificationsOpen(false)}>
        <View style={layout.modalBackdrop}>
          <View accessibilityViewIsModal style={layout.modalCard}>
            <View style={layout.modalHeader}>
              <View style={layout.modalTitleRow}>
                <Icon name="notifications-outline" size={22} color={palette.green} />
                <Text accessibilityRole="header" style={styles.subheading}>Notifikasi</Text>
              </View>
              {unreadCount > 0 && <Pressable accessibilityRole="button"
                onPress={() => setSeenNotificationIds((prev) => [...new Set([...prev, ...notifications.map((n) => n.id)])])}>
                <Text style={styles.link}>Tandai dibaca</Text>
              </Pressable>}
            </View>
            {!notifications.length ? (
              <Text style={styles.muted}>Belum ada notifikasi jadwal kegiatan mendatang.</Text>
            ) : (
              <ScrollView style={layout.notifyList} contentContainerStyle={layout.notifyListContent}>
                {notifications.map((item) => {
                  const unread = !seenNotificationIds.includes(item.id);
                  const isToday = item.tanggal === today();
                  return (
                    <Pressable key={item.id} accessibilityRole="button"
                      onPress={() => {
                        setSeenNotificationIds((prev) => prev.includes(item.id) ? prev : [...prev, item.id]);
                        setNotificationsOpen(false);
                        navigate('jadwal');
                      }}
                      style={({ pressed }) => [layout.notifyItem, unread && layout.notifyUnread, pressed && layout.navPressed]}>
                      <View style={layout.notifyItemTop}>
                        <Tag text={isToday ? 'Hari ini' : 'Mendatang'} tone={isToday ? 'green' : 'gold'} />
                        <Text style={styles.muted}>{item.tanggal} · {item.jam.slice(0, 5)}</Text>
                      </View>
                      <Text style={layout.notifyItemTitle}>{item.kegiatan}</Text>
                      {!!item.lokasi && <Text style={styles.muted}>Lokasi: {item.lokasi}</Text>}
                      {!!item.keterangan && <Text style={styles.muted}>{item.keterangan}</Text>}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            <FormActions>
              <Button label="Lihat jadwal" icon="calendar-outline" onPress={() => {
                setSeenNotificationIds((prev) => [...new Set([...prev, ...notifications.map((n) => n.id)])]);
                setNotificationsOpen(false);
                navigate('jadwal');
              }} />
              <Button label="Tutup" secondary onPress={() => setNotificationsOpen(false)} />
            </FormActions>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
    {splashVisible && <AnimatedSplashScreen done={ready} onFadeOutEnd={() => setSplashVisible(false)} />}
    </View>
  );
}

export default function App() {
  return <SafeAreaProvider><AppContent /></SafeAreaProvider>;
}

const layout = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1 },
  narrow: { paddingHorizontal: 12 },
  header: { backgroundColor: palette.white, borderBottomWidth: 1, borderBottomColor: palette.border },
  headerInner: { flexDirection: 'row', alignItems: 'center', minHeight: 60,
    width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 7, gap: 11 },
  mark: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  brand: { flex: 1, color: palette.ink, fontSize: 17, fontWeight: '800' },
  headerIcon: { backgroundColor: palette.mint, alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 13 },
  notifyIcon: { backgroundColor: palette.mint, alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 22 },
  badge: { position: 'absolute', top: 5, right: 5, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4,
    backgroundColor: palette.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: palette.white },
  badgeText: { color: palette.white, fontSize: 10, fontWeight: '800' },
  accountIcon: { backgroundColor: palette.mint, borderRadius: 22, alignItems: 'center', justifyContent: 'center', width: 44, height: 44 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(16, 63, 55, 0.38)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: palette.white, borderRadius: 22, padding: 18, gap: 12, maxWidth: 460, width: '100%', alignSelf: 'center',
    borderWidth: 1, borderColor: palette.border, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  modalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notifyList: { maxHeight: 340 },
  notifyListContent: { gap: 8 },
  notifyItem: { borderWidth: 1, borderColor: palette.border, borderRadius: 14, padding: 12, gap: 4, backgroundColor: palette.white },
  notifyUnread: { backgroundColor: '#f4fbf8', borderColor: '#b7dfd4' },
  notifyItemTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  notifyItemTitle: { color: palette.ink, fontSize: 15, fontWeight: '700' },
  loginPage: { backgroundColor: '#eaf8f8' },
  loginContent: { flexGrow: 1, width: '100%', maxWidth: 460, alignSelf: 'center' },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 12 },
  message: { flex: 1 },
  success: { backgroundColor: palette.mint },
  failure: { backgroundColor: '#fae8e6' },
  footer: { paddingHorizontal: 12, paddingTop: 3, paddingBottom: 6, backgroundColor: palette.canvas },
  footerInner: { flexDirection: 'row', width: '100%', maxWidth: 430, alignSelf: 'center', gap: 6, padding: 6,
    borderWidth: 1, borderColor: palette.border, borderRadius: 32, backgroundColor: palette.white, elevation: 3 },
  navItem: { flex: 1, minWidth: 44, minHeight: 46, borderRadius: 25, alignItems: 'center', justifyContent: 'center',
    flexDirection: 'row', backgroundColor: palette.canvas },
  navIcon: { borderRadius: 19, width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  activeNav: { flexGrow: 2.6, backgroundColor: palette.mint, gap: 6, paddingHorizontal: 6 },
  navPressed: { opacity: 0.7 },
  activeLabel: { flexShrink: 1, color: palette.green, fontSize: 13, fontWeight: '800' },
});

