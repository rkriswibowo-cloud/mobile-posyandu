import { useEffect, useState, type ReactNode } from 'react';
import { Image, LayoutAnimation, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { File } from 'expo-file-system';
import { launchImageLibraryAsync, type ImagePickerAsset } from 'expo-image-picker';
import { logoUrl, profilePhotoUrl, request, type Branding, type Child, type User } from './api';
import { BrandImage, Button, Card, EmptyState, Field, FormActions, Icon, palette, PanelTitle, SectionHeader, styles, Tag, type IconName, type ScreenActions } from './ui';
import { getFallbackUrl, isFallbackCloudEnabled, prepareFallback, saveFallbackUrl } from './fallbackStorage';
import * as Updates from 'expo-updates';

export type Shortcut = { label: string; icon: IconName; tone: keyof typeof tones; onPress: () => void };
const tones = {
  teal: { bg: '#d5f5eb', fg: '#007e69' },
  rose: { bg: '#fde6ed', fg: '#a93466' },
  amber: { bg: '#fff0ca', fg: '#996000' },
  blue: { bg: '#dff3ff', fg: '#17699a' },
  violet: { bg: '#efe4ff', fg: '#6337a1' },
  orange: { bg: '#ffead7', fg: '#a4461c' },
};

export function Dashboard({ token, busy, run, user, roleLabel, shortcuts, onSchedule, childrenList }: ScreenActions & {
  user: User; roleLabel: string;
  shortcuts: Shortcut[];
  onSchedule: () => void;
  childrenList?: Child[];
}) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 340 || fontScale > 1.25;
  const [dashboard, setDashboard] = useState<{
    jumlah_balita: number; jumlah_ibu_hamil?: number; jumlah_pemeriksaan?: number;
    jadwal_berikutnya: { id: number; tanggal: string; jam: string; kegiatan: string; lokasi: string | null }[];
  } | null>(null);
  async function load() {
    const data = await request<NonNullable<typeof dashboard>>('dashboard', token);
    setDashboard(data);
  }
  useEffect(() => { void run(load); }, []);
  const metrics: { label: string; value?: number; icon: IconName; tone: keyof typeof tones }[] = dashboard ? ([
    { label: user.role === 'user' ? 'Anak terhubung' : 'Balita', value: dashboard.jumlah_balita, icon: 'people-outline', tone: 'teal' },
    { label: 'Ibu hamil', value: dashboard.jumlah_ibu_hamil, icon: 'heart-outline', tone: 'rose' },
    { label: 'Pemeriksaan', value: dashboard.jumlah_pemeriksaan, icon: 'clipboard-outline', tone: 'blue' },
  ] as const).filter(({ value }) => value !== undefined) : [];
  return <>
    <View style={overview.hero}>
      <View pointerEvents="none" style={overview.heroArtFrame}>
        <Image accessible={false} source={require('./assets/dashboard-hero.png')} style={overview.heroArt} resizeMode="cover" />
      </View>
      <View style={[overview.heroHeader, compact && overview.heroCompact]}>
        <View style={[overview.heroGreeting, compact && overview.heroGreetingCompact]}>
          <Text style={overview.role}>Halo, {user.role_label ?? roleLabel}</Text>
          <Text accessibilityRole="header" style={overview.name}>{user.nama}</Text>
          {user.role === 'kader' && (
            <View style={overview.territoryBadge}>
              <Icon name="location-outline" size={14} color="#e1f3ea" />
              <Text style={overview.territoryText} numberOfLines={2}>
                {user.penugasan && user.penugasan.length > 0
                  ? user.penugasan
                      .map((p) =>
                        p.jenis_cakupan === 'posyandu'
                          ? `Posyandu ${p.nama_posyandu ?? '-'} · Desa ${p.nama_desa ?? '-'}`
                          : `Desa ${p.nama_desa ?? '-'}${p.nama_puskesmas ? ` · PKM ${p.nama_puskesmas}` : ''}`,
                      )
                      .join(' • ')
                  : 'Wilayah & Posyandu belum ditetapkan'}
              </Text>
            </View>
          )}
          {user.role === 'user' && (
            <View style={overview.territoryBadge}>
              <Icon name="location-outline" size={14} color="#e1f3ea" />
              <Text style={overview.territoryText} numberOfLines={2}>
                {(() => {
                  const labels = Array.from(
                    new Set(
                      (childrenList ?? [])
                        .map((c) => {
                          if (c.nama_posyandu && c.nama_desa) return `Posyandu ${c.nama_posyandu} · Desa ${c.nama_desa}`;
                          if (c.nama_posyandu) return `Posyandu ${c.nama_posyandu}`;
                          if (c.nama_desa) return `Desa ${c.nama_desa}`;
                          return null;
                        })
                        .filter((v): v is string => !!v),
                    ),
                  );
                  return labels.length ? labels.join(' • ') : 'Wilayah & Posyandu belum ditetapkan';
                })()}
              </Text>
            </View>
          )}
        </View>
      </View>
      {metrics.length > 0 && <View style={[overview.metrics, compact && overview.compactMetrics]}>
        {metrics.map(({ label, value, icon, tone }) => <View key={label} style={overview.metric}>
          <View style={[overview.metricIcon, { backgroundColor: tones[tone].bg }]}>
            <Icon name={icon} size={16} color={tones[tone].fg} />
          </View>
          <Text style={overview.value}>{value}</Text>
          <Text style={overview.metricLabel}>{label}</Text>
        </View>)}
      </View>}
      {!dashboard && !busy && <Pressable accessibilityRole="button" onPress={() => void run(load)}
        style={({ pressed }) => [styles.button, overview.heroReload, pressed && styles.dimmed]}>
        <Text style={[styles.link, overview.heroReloadLabel]}>Muat ringkasan</Text>
      </Pressable>}
    </View>
    <Text accessibilityRole="header" style={styles.subheading}>Layanan utama</Text>
    <View style={overview.tiles}>{shortcuts.map((item) => (
      <Pressable key={item.label} accessibilityRole="button" disabled={busy} onPress={item.onPress}
        style={({ pressed }) => [overview.tile, compact && overview.fullTile, pressed && overview.pressed]}>
        <View style={[overview.tileIcon, { backgroundColor: tones[item.tone].bg }]}>
          <Icon name={item.icon} size={21} color={tones[item.tone].fg} />
        </View>
        <Text style={overview.tileLabel}>{item.label}</Text>
        <Icon name="chevron-forward" size={16} color={palette.muted} />
      </Pressable>
    ))}</View>
    {dashboard && <View style={overview.calendarCard}>
      <View style={overview.calendarTop}>
        <View style={overview.heroTitle}>
          <SectionTitle icon="calendar-outline">Jadwal kegiatan posyandu</SectionTitle>
          {!dashboard.jadwal_berikutnya.length && <Text style={styles.muted}>Belum ada jadwal mendatang.</Text>}
        </View>
        {!compact && <View accessible={false} style={overview.calendarArt}>
          <View style={[overview.leaf, overview.leafLeft]} /><View style={[overview.leaf, overview.leafRight]} />
          <View style={overview.calendarIcon}><Icon name="calendar-outline" size={43} color="#007e69" /></View>
        </View>}
      </View>
      {dashboard.jadwal_berikutnya.slice(0, 2).map((item) => <View key={item.id} style={overview.event}>
        <View style={overview.date}><Text style={overview.day}>{item.tanggal.slice(8, 10)}</Text>
          <Text style={overview.month}>{new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' })
            .format(new Date(`${item.tanggal}T00:00:00Z`))}</Text></View>
        <View style={overview.heroTitle}><Text style={styles.subheading}>{item.kegiatan}</Text>
          <Text style={styles.muted}>{item.jam.slice(0, 5)}{item.lokasi ? ` · ${item.lokasi}` : ''}</Text></View>
      </View>)}
      <Button label="Lihat kalender" icon="arrow-forward-outline" disabled={busy} onPress={onSchedule} />
    </View>}
  </>;
}

function SectionTitle({ icon, children }: { icon: IconName; children: ReactNode }) {
  return <View style={overview.section}><Icon name={icon} size={20} />
    <Text accessibilityRole="header" style={[styles.subheading, overview.sectionLabel]}>{children}</Text></View>;
}

const overview = StyleSheet.create({
  hero: { backgroundColor: '#01595D', padding: 12, borderRadius: 23, gap: 9, overflow: 'hidden' },
  heroHeader: { alignItems: 'flex-start', justifyContent: 'center', minHeight: 120, paddingHorizontal: 4, paddingVertical: 10 },
  heroCompact: { minHeight: 104 },
  heroGreeting: { width: '46%', gap: 5 },
  heroGreetingCompact: { width: '48%' },
  heroTitle: { flex: 1, minWidth: 0, gap: 4 },
  heroArt: { position: 'absolute', right: 0, top: 0, height: '100%', width: '167%' },
  heroArtFrame: { position: 'absolute', right: 0, top: 0, width: '61%', aspectRatio: 1.5, overflow: 'hidden' },
  role: { color: '#e6fff5', fontSize: 13, fontWeight: '700' },
  territoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  territoryText: { color: '#f2fbf7', fontSize: 12, fontWeight: '600', flexShrink: 1 },
  name: { fontSize: 21, fontWeight: '800', color: palette.white, letterSpacing: -0.45 },
  heroReload: { backgroundColor: '#e1f3ea' },
  heroReloadLabel: { color: '#0b5c50' },
  metrics: { flexDirection: 'row', gap: 7 },
  compactMetrics: { flexWrap: 'wrap' },
  metric: { flexGrow: 1, flexBasis: 83, padding: 8, gap: 3, backgroundColor: '#f8fefd', borderRadius: 13 },
  metricIcon: { alignSelf: 'flex-start', padding: 5, borderRadius: 8 },
  value: { color: '#142d29', fontWeight: '800', fontSize: 20, fontVariant: ['tabular-nums'] },
  metricLabel: { color: '#4f6864', fontSize: 11, fontWeight: '700' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '48%', flexGrow: 1, flexDirection: 'row', gap: 8, alignItems: 'center',
    minHeight: 59, padding: 8, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: 15 },
  fullTile: { width: '100%' },
  tileIcon: { padding: 7, borderRadius: 10, backgroundColor: palette.mint },
  tileLabel: { flex: 1, minWidth: 0, color: palette.ink, fontWeight: '700', fontSize: 14 },
  pressed: { backgroundColor: palette.mint },
  event: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 },
  date: { backgroundColor: palette.mint, minWidth: 46, alignItems: 'center', borderRadius: 11, padding: 7 },
  day: { color: palette.forest, fontSize: 18, fontWeight: '800' },
  month: { color: palette.green, fontSize: 12, fontWeight: '600' },
  section: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionLabel: { flex: 1 },
  profileLinks: { gap: 8, borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 12 },
  profileChild: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  calendarCard: { backgroundColor: '#e1f7f3', borderColor: '#c9eae3', borderWidth: 1, borderRadius: 21, padding: 14, gap: 11 },
  calendarTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  calendarArt: { width: 90, height: 70, alignItems: 'center', justifyContent: 'center' },
  calendarIcon: { backgroundColor: '#f8fffd', borderRadius: 15, padding: 8, transform: [{ rotate: '-10deg' }], borderWidth: 1, borderColor: '#a7e3d5' },
  leaf: { position: 'absolute', width: 37, height: 19, borderTopLeftRadius: 26, borderBottomRightRadius: 26, backgroundColor: '#98d8a3' },
  leafLeft: { left: 0, bottom: 16, transform: [{ rotate: '45deg' }] },
  leafRight: { right: 0, bottom: 12, backgroundColor: '#7ad3c0', transform: [{ rotate: '-20deg' }] },
});

export function Reports({ children, busy, onOpen }: { children: Child[]; busy: boolean; onOpen: (child: Child) => void }) {
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState<number | null>(null);
  const shown = children.filter((child) => child.nama.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));
  return <>
    <SectionHeader compact icon="bar-chart-outline" title="Laporan pertumbuhan" />
    {!!children.length && <Field label="Cari nama balita" icon="search-outline" placeholder="Ketik nama" value={filter}
      onChangeText={(value) => { setFilter(value); setExpanded(null); }} />}
    {!shown.length && <EmptyState icon="bar-chart-outline"
      title={filter.trim() ? 'Tidak ada balita yang sesuai pencarian.' : 'Belum ada balita yang bisa ditampilkan.'} />}
    {!!shown.length && <View style={report.list}>
      {shown.map((item, index) => {
        const open = expanded === item.id;
        return <View key={item.id} style={index > 0 ? report.divider : undefined}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} disabled={busy}
            style={[report.row, open && report.selected]} onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setExpanded((current) => current === item.id ? null : item.id);
            }}>
            <View style={report.icon}><Icon name="person-outline" size={18} /></View>
            <Text style={report.name}>{item.nama}</Text>
            <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />
          </Pressable>
          {open && <View style={report.body}>
            <Text style={styles.muted}>Lahir {item.tanggal_lahir}</Text>
            <Button label="Buka grafik" icon="bar-chart-outline" secondary disabled={busy} onPress={() => onOpen(item)} />
          </View>}
        </View>;
      })}
    </View>}
  </>;
}

const report = StyleSheet.create({
  list: { backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: 15, overflow: 'hidden' },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 11, paddingVertical: 8, gap: 10 },
  selected: { backgroundColor: palette.mint },
  icon: { backgroundColor: palette.mint, borderRadius: 11, padding: 8 },
  name: { flex: 1, color: palette.ink, fontSize: 14, fontWeight: '700' },
  body: { backgroundColor: '#f5faf8', gap: 7, padding: 11 },
});

export function Profile({ token, busy, run, signedOut, onLogout, manageBranding, branding, onBrandingChange, onPhotoChange, userId, canManageBackup, pendingExams = 0, onSyncExams }: ScreenActions & {
  signedOut: () => Promise<void>; onLogout: () => void; manageBranding: boolean; branding: Branding;
  onBrandingChange: (value: Branding) => void;
  onPhotoChange?: (version: string | null) => void;
  userId?: number;
  canManageBackup?: boolean;
  pendingExams?: number;
  onSyncExams?: () => Promise<void>;
}) {
  const [data, setData] = useState<{
    profil: User & { username: string; photo_version: string | null };
    balita: { id: number; nama: string; hubungan: string }[];
    ibu_hamil?: { id: number; nama: string; usia_kehamilan?: number; status_verifikasi: string }[];
    penugasan?: { id: number; jenis_cakupan: string; nama_desa?: string | null; nama_posyandu?: string | null }[];
  } | null>(null);
  const [photoEditor, setPhotoEditor] = useState(false);
  const [photoDraft, setPhotoDraft] = useState<ImagePickerAsset | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  async function load() {
    setData(await request<NonNullable<typeof data>>('profil', token));
  }
  useEffect(() => { void run(load); }, []);
  const mismatch = !!repeat && newPassword !== repeat;
  function togglePhoto() {
    setPhotoEditor(!photoEditor);
    setPhotoDraft(null);
    setRemovePhoto(false);
  }

  async function savePhoto() {
    const result = removePhoto
      ? await request<{ photo_version: string | null }>('profil/foto', token, undefined, 'DELETE')
      : photoDraft && await request<{ photo_version: string | null }>('profil/foto', token,
        { photo_base64: await readAppImage(photoDraft.uri) }, 'PUT');
    if (!result) return;
    setData((current) => current && { ...current, profil: { ...current.profil, photo_version: result.photo_version } });
    onPhotoChange?.(result.photo_version);
    setPhotoEditor(false);
    setPhotoDraft(null);
    setRemovePhoto(false);
  }
  const togglePassword = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPasswordOpen(!passwordOpen);
    if (passwordOpen) {
      setOldPassword('');
      setNewPassword('');
      setRepeat('');
    }
  };
  return <>
    {data ? <Card>
      <View style={account.profile}>
        <View style={account.avatar}><BrandImage uri={removePhoto ? undefined : photoDraft?.uri ?? profilePhotoUrl(data.profil.photo_version)}
          token={photoDraft ? undefined : token} size={54} cover fallback={<Icon name="person-outline" size={27} />} /></View>
        <View style={account.identity}>
          <Text accessibilityRole="header" style={styles.subheading}>{data.profil.nama}</Text>
          <Text style={styles.muted}>{data.profil.username}</Text>
          <Tag text={{ admin: 'Admin', kader: 'Kader', bidan: 'Bidan', user: 'Orang tua / wali' }[data.profil.role]} />
        </View>
      </View>
      {!photoEditor ? <Button label="Edit foto profil" icon="camera-outline" secondary disabled={busy} onPress={togglePhoto} /> : <>
        <Text style={styles.muted}>PNG atau JPG, maks. 2 MB dan 2.048 × 2.048 piksel.</Text>
        <Button label="Pilih dari galeri" icon="image-outline" secondary disabled={busy} onPress={() => void run(async () => {
          const image = await pickAppImage();
          if (image) {
            setPhotoDraft(image);
            setRemovePhoto(false);
          }
        })} />
        {!!data.profil.photo_version && !removePhoto && <Button label="Hapus foto profil" icon="trash-outline" danger disabled={busy}
          onPress={() => { setPhotoDraft(null); setRemovePhoto(true); }} />}
        <FormActions>
          <Button label={removePhoto ? 'Konfirmasi hapus foto' : 'Simpan foto'} icon="checkmark-outline"
            disabled={busy || (!photoDraft && !removePhoto)} onPress={() => void run(savePhoto)} />
          <Button label="Batal" secondary disabled={busy} onPress={togglePhoto} />
        </FormActions>
      </>}
      {!!data.balita.length && <View style={overview.profileLinks}>
        <Text style={styles.subheading}>Anak terhubung</Text>
        {data.balita.map((item) => <View key={item.id} style={overview.profileChild}>
          <Text style={[styles.muted, overview.heroTitle]}>{item.nama}</Text><Tag text={item.hubungan} tone="neutral" />
        </View>)}
      </View>}
      {!!data.ibu_hamil?.length && <View style={overview.profileLinks}>
        <Text style={styles.subheading}>Profil kehamilan terhubung</Text>
        {data.ibu_hamil.map((item) => <View key={item.id} style={overview.profileChild}>
          <Text style={[styles.muted, overview.heroTitle]}>{item.nama} ({item.usia_kehamilan ?? 0} mg)</Text>
          <Tag text={item.status_verifikasi} tone={item.status_verifikasi === 'terverifikasi' ? 'green' : 'gold'} />
        </View>)}
      </View>}
      {data.profil.role === 'kader' && <View style={overview.profileLinks}>
        <Text style={styles.subheading}>Wilayah penugasan aktif</Text>
        {!data.penugasan?.length ? (
          <Text style={styles.muted}>Belum ada penugasan aktif. Hubungi Superadmin.</Text>
        ) : data.penugasan.map((p) => <View key={p.id} style={overview.profileChild}>
          <Text style={[styles.muted, overview.heroTitle]}>
            {p.jenis_cakupan === 'posyandu'
              ? `Posyandu ${p.nama_posyandu ?? '-'} · Desa ${p.nama_desa ?? '-'}`
              : `Desa ${p.nama_desa ?? '-'}`}
          </Text>
          <Tag text={p.jenis_cakupan} tone="green" />
        </View>)}
      </View>}
    </Card> : <Button label="Muat profil" icon="refresh-outline" secondary disabled={busy} onPress={() => void run(load)} />}
    <Text accessibilityRole="header" style={styles.subheading}>Pengaturan</Text>
    <View style={account.settings}>
      <UpdateSetting busy={busy} />
      {manageBranding && <BrandingSetting token={token} busy={busy} run={run} branding={branding} onSave={onBrandingChange} />}
      {canManageBackup && (
        <BackupSetting
          token={token}
          userId={userId}
          canEditUrl={manageBranding}
          busy={busy}
          run={run}
          pendingExams={pendingExams}
          onSyncExams={onSyncExams}
        />
      )}
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: passwordOpen }} disabled={busy}
        onPress={togglePassword} style={({ pressed }) => [account.setting, (manageBranding || canManageBackup) && account.divider, pressed && account.pressed]}>
        <View style={account.settingIcon}><Icon name="lock-closed-outline" size={19} /></View>
        <Text style={account.settingTitle}>Ubah kata sandi</Text>
        <Icon name={passwordOpen ? 'chevron-up' : 'chevron-down'} size={18} />
      </Pressable>
      {passwordOpen && <View style={account.passwordForm}>
      <Field label="Kata sandi lama" icon="lock-closed-outline" secureTextEntry autoCapitalize="none"
        value={oldPassword} onChangeText={setOldPassword} editable={!busy} />
      <Field label="Kata sandi baru" icon="key-outline" secureTextEntry autoCapitalize="none" value={newPassword} onChangeText={setNewPassword} editable={!busy} />
      <Field label="Ulangi kata sandi baru" icon="checkmark-outline" secureTextEntry autoCapitalize="none" value={repeat} onChangeText={setRepeat} editable={!busy} />
      {mismatch && <Text style={styles.error}>Konfirmasi kata sandi belum cocok.</Text>}
      <FormActions><Button label="Simpan kata sandi" icon="checkmark-outline" disabled={busy || !oldPassword || newPassword.length < 8 || newPassword !== repeat}
        onPress={() => void run(async () => {
          await request('profil/kata-sandi', token, { kata_sandi_lama: oldPassword, kata_sandi_baru: newPassword }, 'PUT');
          await signedOut();
        })} />
        <Button label="Batal" secondary disabled={busy} onPress={togglePassword} />
      </FormActions>
      </View>}
    </View>
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => setLogoutOpen(true)}
      style={({ pressed }) => [account.signOutPill, pressed && account.signOutPressed]}>
      <Icon name="log-out-outline" size={19} color={palette.white} />
      <Text style={account.signOutText}>Keluar dari akun</Text>
    </Pressable>
    <Modal transparent visible={logoutOpen} animationType="fade" onRequestClose={() => setLogoutOpen(false)}>
      <View style={account.modalBackdrop}>
        <View accessibilityViewIsModal style={account.modal}>
          <View style={account.warningIcon}><Icon name="log-out-outline" size={26} color={palette.danger} /></View>
          <Text accessibilityRole="header" style={styles.heading}>Yakin ingin keluar?</Text>
          <Text style={styles.muted}>Kamu perlu masuk lagi untuk mengakses akun.</Text>
          <Button label="Batal" secondary onPress={() => setLogoutOpen(false)} />
          <Pressable accessibilityRole="button" onPress={() => {
            setLogoutOpen(false);
            onLogout();
          }} style={({ pressed }) => [styles.button, account.signOut, pressed && account.signOutPressed]}>
            <Icon name="log-out-outline" size={19} color={palette.white} />
            <Text style={styles.buttonText}>Ya, keluar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  </>;
}

const maxImageBytes = 2 * 1024 * 1024;

async function pickAppImage() {
  const selection = await launchImageLibraryAsync({ mediaTypes: ['images'] });
  if (selection.canceled) return null;
  const asset = selection.assets[0];
  if (Math.max(asset.width, asset.height) > 2048) throw new Error('Ukuran gambar maksimal 2.048 × 2.048 piksel.');
  if ((asset.fileSize ?? 0) > maxImageBytes) throw new Error('Ukuran gambar maksimal 2 MB.');
  if (asset.mimeType && !['image/png', 'image/jpeg'].includes(asset.mimeType)) throw new Error('Pilih gambar PNG atau JPG.');
  return asset;
}

async function readAppImage(uri: string) {
  const file = new File(uri);
  if (file.size > maxImageBytes) throw new Error('Ukuran gambar maksimal 2 MB.');
  return file.base64();
}

function BackupSetting({
  token,
  userId,
  canEditUrl,
  busy,
  run,
  pendingExams,
  onSyncExams,
}: {
  token: string;
  userId?: number;
  canEditUrl: boolean;
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  pendingExams: number;
  onSyncExams?: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [urlInput, setUrlInput] = useState(() => getFallbackUrl());
  const [savedMsg, setSavedMsg] = useState('');
  const active = isFallbackCloudEnabled();

  function toggle() {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    if (!open) {
      setUrlInput(getFallbackUrl());
      setSavedMsg('');
    }
    setOpen(!open);
  }

  async function saveUrl() {
    const saved = await saveFallbackUrl(urlInput);
    if (saved && userId) {
      await prepareFallback(userId, token);
    }
    setSavedMsg(saved ? 'URL Apps Script tersimpan & terhubung.' : 'URL Apps Script dihapus (mode lokal HP).');
  }

  return <>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} disabled={busy} onPress={toggle}
      style={({ pressed }) => [account.setting, canEditUrl && account.divider, pressed && account.pressed]}>
      <View style={account.settingIcon}><Icon name="cloud-upload-outline" size={19} /></View>
      <Text style={account.settingTitle}>Penyimpanan cadangan (Apps Script)</Text>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />
    </Pressable>
    {open && <View style={account.passwordForm}>
      <View style={styles.row}>
        <Tag text={active ? 'Cadangan Google aktif' : 'Mode lokal HP saja'} tone={active ? 'green' : 'neutral'} />
        <Tag text={`${pendingExams} pemeriksaan tertunda`} tone={pendingExams > 0 ? 'gold' : 'neutral'} />
      </View>
      <Text style={styles.muted}>
        Jika server utama sedang down, pemeriksaan balita disimpan terenkripsi di HP dan dicadangkan ke Google Apps Script.
      </Text>
      {canEditUrl && <>
        <Field
          label="URL Web App Apps Script (/exec)"
          placeholder="https://script.google.com/macros/s/.../exec"
          value={urlInput}
          onChangeText={(text) => { setUrlInput(text); setSavedMsg(''); }}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
        />
        {!!savedMsg && <Text accessibilityLiveRegion="polite" style={styles.link}>{savedMsg}</Text>}
        <FormActions>
          <Button label="Simpan URL cadangan" icon="checkmark-outline" disabled={busy} onPress={() => void run(saveUrl)} />
          {!!urlInput.trim() && (
            <Button label="Kosongkan URL" secondary disabled={busy} onPress={() => { setUrlInput(''); void run(() => saveFallbackUrl('').then(() => setSavedMsg('URL Apps Script dihapus.'))); }} />
          )}
        </FormActions>
      </>}
      {onSyncExams && (
        <Button
          label={pendingExams > 0 ? `Sinkronkan (${pendingExams} tertunda)` : 'Sinkronkan pemeriksaan'}
          icon="sync-outline"
          secondary={!pendingExams}
          disabled={busy}
          onPress={() => void run(onSyncExams)}
        />
      )}
    </View>}
  </>;
}

function BrandingSetting({ token, busy, run, branding, onSave }: ScreenActions & {
  branding: Branding; onSave: (value: Branding) => void;
}) {
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<ImagePickerAsset | null>(null);
  const [useDefaultLogo, setUseDefaultLogo] = useState(false);
  const [name, setName] = useState('');
  const [developer, setDeveloper] = useState('');
  const [organization, setOrganization] = useState('');
  const [saved, setSaved] = useState('');
  const logo = logoUrl(branding.logo_version);

  function toggle() {
    if (!open) {
      setName(branding.app_name);
      setDeveloper(branding.developed_by ?? '');
      setOrganization(branding.used_by ?? '');
      setImage(null);
      setUseDefaultLogo(false);
      setSaved('');
    }
    setOpen(!open);
  }

  async function choose() {
    const asset = await pickAppImage();
    if (!asset) return;
    setImage(asset);
    setUseDefaultLogo(false);
    setSaved('');
  }

  async function save() {
    const payload: { app_name: string; developed_by: string; used_by: string; logo_base64?: string | null } = {
      app_name: name, developed_by: developer, used_by: organization,
    };
    if (image) {
      payload.logo_base64 = await readAppImage(image.uri);
    } else if (useDefaultLogo) {
      payload.logo_base64 = null;
    }
    const updated = await request<Branding>('branding', token, payload, 'PUT');
    onSave(updated);
    setName(updated.app_name);
    setDeveloper(updated.developed_by ?? '');
    setOrganization(updated.used_by ?? '');
    setImage(null);
    setUseDefaultLogo(false);
    setSaved('Identitas aplikasi tersimpan.');
  }

  return <>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} disabled={busy} onPress={toggle}
      style={({ pressed }) => [account.setting, pressed && account.pressed]}>
      <View style={account.settingIcon}><Icon name="image-outline" size={19} /></View>
      <Text style={account.settingTitle}>Identitas aplikasi</Text>
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />
    </Pressable>
    {open && <View style={account.passwordForm}>
      <Field label="Nama aplikasi" value={name} onChangeText={setName} maxLength={60} editable={!busy} />
      <Field label="Dikembangkan oleh (opsional)" value={developer} onChangeText={setDeveloper} maxLength={80} editable={!busy} />
      <Field label="Dipakai oleh (opsional)" value={organization} onChangeText={setOrganization} maxLength={80} editable={!busy} />
      <Text style={styles.label}>Logo aplikasi</Text>
      <View style={account.logoPreview}>
        <BrandImage uri={useDefaultLogo ? undefined : image?.uri ?? logo} size={72}
          fallback={<Image accessible={false} source={require('./assets/posyandu-logo.png')} resizeMode="contain" style={{ width: 72, height: 72, borderRadius: 16 }} />} />
      </View>
      <Text style={styles.muted}>PNG atau JPG, maks. 2 MB dan 2.048 × 2.048 piksel.</Text>
      {!!saved && <Text accessibilityLiveRegion="polite" style={styles.link}>{saved}</Text>}
      <Button label={image ? 'Pilih gambar lain' : 'Pilih dari galeri'} icon="image-outline" secondary disabled={busy} onPress={() => void run(choose)} />
      {!useDefaultLogo && (!!logo || !!image) && <Button label="Gunakan logo bawaan" secondary disabled={busy}
        onPress={() => { setImage(null); setUseDefaultLogo(true); setSaved(''); }} />}
      <FormActions>
        <Button label="Simpan identitas" icon="checkmark-outline" disabled={busy || !name.trim()} onPress={() => void run(save)} />
        <Button label="Tutup" secondary disabled={busy} onPress={toggle} />
      </FormActions>
    </View>}
  </>;
}

function UpdateSetting({ busy }: { busy: boolean }) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('');
  const state = Updates.useUpdates();
  const enabled = !__DEV__ && Updates.isEnabled;
  const pending = state.isUpdatePending;
  const available = state.isUpdateAvailable;
  const loading = working || state.isChecking || state.isDownloading;
  const failed = !!(state.checkError || state.downloadError);
  const badge = pending ? 'Siap' : available ? 'Baru' : '';

  async function check() {
    if (!enabled || busy || loading || pending) return;
    setWorking(true);
    setMessage('');
    try {
      const result = await Updates.checkForUpdateAsync();
      if (result.isAvailable || result.isRollBackToEmbedded) {
        const next = await Updates.fetchUpdateAsync();
        if (!next.isNew && !next.isRollBackToEmbedded) setMessage('Belum ada pembaruan yang bisa diunduh.');
      } else {
        setMessage('Aplikasi sudah menggunakan versi terbaru.');
      }
    } catch {
      setMessage('Pembaruan belum berhasil. Periksa koneksi dan coba lagi nanti.');
    } finally {
      setWorking(false);
    }
  }

  async function apply() {
    if (!enabled || busy || loading || !pending) return;
    setWorking(true);
    setMessage('');
    try {
      await Updates.reloadAsync();
    } catch {
      setMessage('Pembaruan belum berhasil diterapkan. Tutup sepenuhnya lalu buka kembali aplikasi.');
    } finally {
      setWorking(false);
    }
  }

  let status = 'Pembaruan diperiksa otomatis saat aplikasi dibuka.';
  if (!enabled) status = __DEV__ ? 'Pembaruan tersedia di APK rilis. Expo Go memakai server pengembangan.' : 'Pembaruan tidak aktif pada versi ini.';
  else if (pending) status = 'Pembaruan siap diterapkan. Tekan Terapkan pembaruan atau tutup sepenuhnya lalu buka kembali aplikasi.';
  else if (state.isDownloading) status = 'Mengunduh pembaruan…';
  else if (loading) status = 'Memeriksa pembaruan…';
  else if (message) status = message;
  else if (failed) status = 'Pembaruan belum berhasil. Versi saat ini tetap bisa digunakan.';
  else if (available) status = 'Pembaruan tersedia untuk diunduh.';
  else if (state.lastCheckForUpdateTimeSinceRestart) status = 'Aplikasi sudah menggunakan versi terbaru.';

  return <View style={account.updateRow}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
      onPress={() => setOpen(!open)} style={({ pressed }) => [account.setting, pressed && account.pressed]}>
      <View style={account.settingIcon}><Icon name="cloud-download-outline" size={19} /></View>
      <Text style={account.settingTitle}>Pembaruan aplikasi</Text>
      {enabled && !!badge && <Tag text={badge} />}
      <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />
    </Pressable>
    {open && <View style={account.passwordForm}>
      <Text accessibilityLiveRegion="polite" style={styles.muted}>{status}</Text>
      {enabled && (pending
        ? <Button label="Terapkan pembaruan" icon="refresh-outline" disabled={busy || loading} onPress={() => void apply()} />
        : <Button secondary label={available ? 'Unduh pembaruan' : 'Periksa pembaruan'}
          disabled={busy || loading} onPress={() => void check()} />)}
    </View>}
  </View>;
}

const account = StyleSheet.create({
  updateRow: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { backgroundColor: palette.mint, width: 54, height: 54, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  identity: { flex: 1, minWidth: 0, gap: 4 },
  settings: { backgroundColor: palette.white, borderWidth: 1, borderColor: palette.border, borderRadius: 16, overflow: 'hidden' },
  setting: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 10, paddingHorizontal: 12, paddingVertical: 7 },
  settingIcon: { backgroundColor: palette.mint, width: 35, height: 35, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  settingTitle: { flex: 1, color: palette.ink, fontWeight: '700', fontSize: 14 },
  pressed: { backgroundColor: palette.canvas },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
  passwordForm: { backgroundColor: '#f5faf8', padding: 12, gap: 10 },
  signOut: { backgroundColor: palette.danger },
  signOutPill: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4,
    paddingHorizontal: 26, paddingVertical: 12, borderRadius: 999, backgroundColor: palette.danger },
  signOutPressed: { backgroundColor: '#7f2727' },
  signOutText: { color: palette.white, fontWeight: '700', fontSize: 14 },
  modalBackdrop: { flex: 1, backgroundColor: '#11282288', padding: 20, alignItems: 'center', justifyContent: 'center' },
  modal: { width: '100%', maxWidth: 390, padding: 20, borderRadius: 23, gap: 12, backgroundColor: palette.white },
  warningIcon: { alignSelf: 'flex-start', backgroundColor: '#fcecea', padding: 11, borderRadius: 14 },
  logoPreview: { alignSelf: 'center', width: 92, height: 92, borderRadius: 18, borderWidth: 1, borderColor: palette.border,
    backgroundColor: palette.white, alignItems: 'center', justifyContent: 'center' },
});
