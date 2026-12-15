import { useEffect, useState, type ReactNode } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, TextInput, type TextInputProps, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

export type IconName = keyof typeof Ionicons.glyphMap;
export const palette = {
  ink: '#142d29', muted: '#4f6864', green: '#0b5c50', forest: '#103f37', mint: '#e1f3ea',
  canvas: '#f4f8f6', border: '#d9e7e1', white: '#ffffff', danger: '#9b3030',
};

export function Icon({ name, size = 22, color = palette.green }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function BrandImage({ uri, size, fallback, token, cover }: {
  uri?: string; size: number; fallback: ReactNode; token?: string; cover?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const [authorizedUri, setAuthorizedUri] = useState<{ source: string; dataUri: string }>();

  useEffect(() => {
    if (!uri || !token) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(uri, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Image fetch failed');
        const blob = await response.blob();
        const dataUri = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Invalid image')));
          reader.onerror = () => reject(new Error('FileReader error'));
          reader.readAsDataURL(blob);
        });
        if (!controller.signal.aborted) setAuthorizedUri({ source: uri, dataUri });
      } catch {
        if (!controller.signal.aborted) setFailed(uri);
      }
    })();
    return () => controller.abort();
  }, [uri, token]);

  const activeUri = token ? (authorizedUri && authorizedUri.source === uri ? authorizedUri.dataUri : undefined) : uri;
  if (!uri || failed === uri) return fallback;
  if (!activeUri) return fallback;
  return <Image accessible={false} source={{ uri: activeUri }}
    resizeMode={cover ? 'cover' : 'contain'} onError={() => setFailed(uri)}
    style={{ width: size, height: size, borderRadius: cover ? size / 2 : 0 }} />;
}

export function Button({ label, onPress, disabled, secondary, danger, icon, accessibilityLabel }: {
  label: string; onPress: () => void; disabled?: boolean; secondary?: boolean; danger?: boolean; icon?: IconName; accessibilityLabel?: string;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, secondary && styles.secondary, danger && styles.dangerButton, (disabled || pressed) && styles.dimmed]}>
      {icon && <Icon name={icon} size={18} color={danger ? palette.danger : secondary ? palette.green : palette.white} />}
      <Text style={[secondary || danger ? styles.link : styles.buttonText, danger && styles.error]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, icon, ...props }: TextInputProps & { label: string; icon?: IconName }) {
  const [focused, setFocused] = useState(false);
  return <View style={styles.group}><Text style={styles.label}>{label}</Text>
    <View style={[styles.fieldShell, focused && styles.fieldFocused, props.editable === false && styles.dimmed]}>
      {icon && <View style={styles.fieldIcon}><Icon name={icon} size={18} color={palette.muted} /></View>}
      <TextInput accessibilityLabel={label} placeholderTextColor={palette.muted} selectionColor="#70beab"
        {...props} onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
        style={[styles.input, icon && styles.inputWithIcon, props.multiline && styles.multiline, props.style]} />
    </View>
  </View>;
}

export function Choices({ label, options, value, onChange, disabled }: {
  label: string; options: { value: string; label: string }[]; value: string;
  onChange: (value: string) => void; disabled?: boolean;
}) {
  return <View style={styles.group}><Text style={styles.label}>{label}</Text>
    <View style={styles.row}>{options.map((option) => (
      <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: option.value === value }}
        disabled={disabled} onPress={() => onChange(option.value)}
        style={[styles.choice, option.value === value && styles.selected]}>
        <Text style={option.value === value ? styles.buttonText : styles.link}>{option.label}</Text>
      </Pressable>
    ))}</View></View>;
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function SectionHeader({ icon, title, subtitle, compact }: { icon: IconName; title: string; subtitle?: string; compact?: boolean }) {
  return <View style={[styles.sectionHeader, compact && styles.sectionCompact]}>
    <View style={styles.sectionIcon}><Icon name={icon} size={25} /></View>
    <View style={styles.headerText}><Text accessibilityRole="header" style={compact ? styles.subheading : styles.heading}>{title}</Text>
      {!!subtitle && <Text style={styles.muted}>{subtitle}</Text>}</View>
  </View>;
}

export function PanelTitle({ icon, title, description }: { icon: IconName; title: string; description?: string }) {
  return <View style={styles.panelTitle}>
    <View style={styles.panelIcon}><Icon name={icon} size={20} /></View>
    <View style={styles.headerText}><Text accessibilityRole="header" style={styles.subheading}>{title}</Text>
      {!!description && <Text style={styles.muted}>{description}</Text>}</View>
  </View>;
}

export function EmptyState({ title, icon = 'file-tray-outline' }: { title: string; icon?: IconName }) {
  return <View style={styles.empty}><View style={styles.sectionIcon}><Icon name={icon} size={24} /></View>
    <Text style={styles.emptyText}>{title}</Text></View>;
}

export function Tag({ text, tone = 'green' }: { text: string; tone?: 'green' | 'gold' | 'neutral' }) {
  return <View style={[styles.tag, tone === 'gold' && styles.tagGold, tone === 'neutral' && styles.tagNeutral]}>
    <Text style={[styles.tagText, tone === 'gold' && styles.tagGoldText, tone === 'neutral' && styles.muted]}>{text}</Text>
  </View>;
}

export function FormActions({ children }: { children: ReactNode }) {
  return <View style={styles.formActions}>{children}</View>;
}

export function FieldGrid({ children }: { children: ReactNode[] }) {
  const { width, fontScale } = useWindowDimensions();
  const columns = width >= 460 && fontScale <= 1.2;
  return <View style={styles.fieldGrid}>{children.map((field, index) => (
    <View key={index} style={columns ? styles.half : styles.full}>{field}</View>
  ))}</View>;
}

export function SuccessModal({
  visible,
  title = 'Berhasil',
  message,
  onClose,
}: {
  visible: boolean;
  title?: string;
  message: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(onClose, 2600);
    return () => clearTimeout(timer);
  }, [visible, onClose]);

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <View style={styles.successBadge}>
            <Icon name="checkmark-circle" size={34} color={palette.green} />
          </View>
          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalMessage}>{message}</Text>
          <View style={styles.modalSingleAction}>
            <Button label="Oke" icon="checkmark-outline" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function ConfirmModal({
  visible,
  title = 'Konfirmasi Hapus',
  message,
  confirmLabel = 'Hapus',
  busy = false,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <Pressable style={styles.modalBackdrop} onPress={busy ? undefined : onCancel}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <View style={styles.dangerBadge}>
            <Icon name="trash-outline" size={30} color={palette.danger} />
          </View>
          <Text style={styles.modalTitle}>{title}</Text>
          <Text style={styles.modalMessage}>{message}</Text>
          <View style={styles.modalActions}>
            <View style={styles.modalActionItem}>
              <Button label="Batal" secondary disabled={busy} onPress={onCancel} />
            </View>
            <View style={styles.modalActionItem}>
              <Button label={busy ? 'Menghapus…' : confirmLabel} danger icon="trash-outline" disabled={busy} onPress={onConfirm} />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month || check.getUTCDate() !== day) return null;
  return { year, month, day };
}

function formatDateDisplay(value: string): string {
  const parsed = parseIsoDate(value);
  if (!parsed) return '';
  return `${parsed.day} ${MONTH_NAMES[parsed.month].slice(0, 3)} ${parsed.year} (${value})`;
}

export function DatePickerField({
  label,
  value,
  onChange,
  disabled = false,
  optional = false,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  optional?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pickingYear, setPickingYear] = useState(false);
  const todayIso = today();
  const initial = parseIsoDate(value) ?? parseIsoDate(todayIso) ?? { year: 2026, month: 0, day: 1 };
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  function openCalendar() {
    if (disabled) return;
    const base = parseIsoDate(value) ?? parseIsoDate(todayIso) ?? { year: 2026, month: 0, day: 1 };
    setViewYear(base.year);
    setViewMonth(base.month);
    setPickingYear(false);
    setOpen(true);
  }

  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  }

  function selectDay(day: number) {
    const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    onChange(iso);
    setOpen(false);
  }

  const firstWeekday = (new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const display = formatDateDisplay(value);
  const currentYear = parseIsoDate(todayIso)?.year ?? 2026;
  const yearBase = Math.floor(viewYear / 12) * 12;

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={openCalendar}
        style={({ pressed }) => [
          styles.fieldShell,
          styles.dateTrigger,
          disabled && styles.dimmed,
          pressed && { opacity: 0.85 },
        ]}
      >
        <Icon name="calendar-outline" size={19} color={palette.green} />
        <Text style={[styles.dateText, !display && styles.datePlaceholder]} numberOfLines={1}>
          {display || 'Pilih tanggal'}
        </Text>
        <Icon name="chevron-down" size={17} color={palette.muted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.dateCard} onPress={() => {}}>
            <View style={styles.dateHeader}>
              <Pressable accessibilityLabel="Bulan sebelumnya" onPress={() => (pickingYear ? setViewYear((y) => y - 12) : shiftMonth(-1))} style={styles.dateNavBtn}>
                <Icon name="chevron-back" size={20} color={palette.ink} />
              </Pressable>
              <Pressable onPress={() => setPickingYear((v) => !v)} style={styles.dateTitleBtn}>
                <Text style={styles.dateTitle}>
                  {pickingYear ? `${yearBase} – ${yearBase + 11}` : `${MONTH_NAMES[viewMonth]} ${viewYear}`}
                </Text>
                <Icon name={pickingYear ? 'calendar-outline' : 'caret-down'} size={14} color={palette.green} />
              </Pressable>
              <Pressable accessibilityLabel="Bulan berikutnya" onPress={() => (pickingYear ? setViewYear((y) => y + 12) : shiftMonth(1))} style={styles.dateNavBtn}>
                <Icon name="chevron-forward" size={20} color={palette.ink} />
              </Pressable>
            </View>

            {pickingYear ? (
              <View style={styles.yearGrid}>
                {Array.from({ length: 12 }, (_, idx) => {
                  const y = yearBase + idx;
                  const active = y === viewYear;
                  return (
                    <Pressable
                      key={y}
                      onPress={() => {
                        setViewYear(y);
                        setPickingYear(false);
                      }}
                      style={[styles.yearCell, active && styles.dayCellActive, y === currentYear && !active && styles.dayCellToday]}
                    >
                      <Text style={[styles.dayText, active && styles.dayTextActive]}>{y}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <>
                <View style={styles.weekRow}>
                  {WEEKDAYS.map((day) => (
                    <Text key={day} style={styles.weekLabel}>{day}</Text>
                  ))}
                </View>
                {Array.from({ length: Math.ceil((firstWeekday + daysInMonth) / 7) }, (_, week) => (
                  <View key={week} style={styles.weekRow}>
                    {Array.from({ length: 7 }, (_, col) => {
                      const day = week * 7 + col - firstWeekday + 1;
                      if (day < 1 || day > daysInMonth) return <View key={col} style={styles.dayCell} />;
                      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                      const selected = value === iso;
                      const isToday = todayIso === iso;
                      return (
                        <Pressable
                          key={col}
                          onPress={() => selectDay(day)}
                          style={[
                            styles.dayCell,
                            isToday && !selected && styles.dayCellToday,
                            selected && styles.dayCellActive,
                          ]}
                        >
                          <Text style={[styles.dayText, isToday && !selected && styles.dayTextToday, selected && styles.dayTextActive]}>
                            {day}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </>
            )}

            <View style={styles.dateFooter}>
              <Pressable
                onPress={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                style={styles.dateFooterBtn}
              >
                <Text style={styles.link}>Hari ini</Text>
              </Pressable>
              {optional && !!value && (
                <Pressable
                  onPress={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  style={styles.dateFooterBtn}
                >
                  <Text style={styles.error}>Kosongkan</Text>
                </Pressable>
              )}
              <Pressable onPress={() => setOpen(false)} style={styles.dateFooterBtn}>
                <Text style={styles.muted}>Batal</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

export const styles = StyleSheet.create({
  loading: { flex: 1 },
  page: { flex: 1, backgroundColor: palette.canvas },
  content: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 24, gap: 16, width: '100%', maxWidth: 660, alignSelf: 'center' },
  heading: { color: palette.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  subheading: { color: palette.ink, fontWeight: '700', fontSize: 17 },
  muted: { color: palette.muted, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: palette.white, borderColor: palette.border, borderWidth: 1, borderRadius: 20, padding: 16, gap: 10 },
  group: { gap: 7 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: { color: palette.ink, fontSize: 14, fontWeight: '600', marginTop: 4 },
  input: { paddingVertical: 11, paddingHorizontal: 12, minHeight: 49, flex: 1, color: palette.ink, fontSize: 16 },
  fieldShell: { flexDirection: 'row', alignItems: 'center', borderColor: '#c5d9d2', borderWidth: 1, backgroundColor: '#f8fbfa', borderRadius: 13 },
  fieldFocused: { borderColor: palette.green, backgroundColor: palette.white },
  fieldIcon: { paddingLeft: 12 },
  inputWithIcon: { paddingLeft: 9 },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  button: { backgroundColor: palette.green, borderRadius: 13, minHeight: 48, paddingVertical: 11, paddingHorizontal: 14, gap: 7,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  secondary: { backgroundColor: palette.mint },
  dangerButton: { backgroundColor: '#fcecea' },
  choice: { backgroundColor: palette.mint, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 8, justifyContent: 'center', minHeight: 44, maxWidth: '100%' },
  selected: { backgroundColor: palette.green },
  dimmed: { opacity: 0.58 },
  buttonText: { color: palette.white, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  link: { color: palette.green, fontWeight: '700', flexShrink: 1 },
  error: { color: palette.danger, fontSize: 15 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: palette.mint,
    borderWidth: 1, borderColor: palette.border, borderRadius: 22, padding: 15 },
  sectionCompact: { padding: 8, borderRadius: 16, gap: 8 },
  sectionIcon: { backgroundColor: palette.white, alignItems: 'center', justifyContent: 'center', width: 49, height: 49, borderRadius: 15 },
  headerText: { flex: 1, minWidth: 0, gap: 4 },
  panelTitle: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 3 },
  panelIcon: { backgroundColor: palette.mint, alignItems: 'center', justifyContent: 'center', width: 39, height: 39, borderRadius: 11 },
  empty: { alignItems: 'center', gap: 9, backgroundColor: palette.canvas, borderRadius: 17, padding: 16 },
  emptyText: { color: palette.muted, fontSize: 14, textAlign: 'center' },
  tag: { alignSelf: 'flex-start', maxWidth: '100%', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: palette.mint },
  tagGold: { backgroundColor: '#fff1d9' },
  tagNeutral: { backgroundColor: '#eff4f3' },
  tagText: { color: palette.green, fontSize: 12, fontWeight: '700' },
  tagGoldText: { color: '#805319' },
  formActions: { gap: 8, borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 12, marginTop: 4 },
  fieldGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 3 },
  half: { width: '48%', flexGrow: 1 },
  full: { width: '100%' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 63, 55, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: palette.white,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 22,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: palette.border,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  successBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: palette.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  dangerBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fcecea',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  modalTitle: { color: palette.ink, fontSize: 19, fontWeight: '800', textAlign: 'center' },
  modalMessage: { color: palette.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  modalSingleAction: { width: '100%', marginTop: 6 },
  modalActions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 8 },
  modalActionItem: { flex: 1 },
  dateTrigger: { minHeight: 49, paddingHorizontal: 12, gap: 9 },
  dateText: { flex: 1, color: palette.ink, fontSize: 15 },
  datePlaceholder: { color: palette.muted },
  dateCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: palette.white,
    borderRadius: 24,
    padding: 18,
    gap: 8,
    borderWidth: 1,
    borderColor: palette.border,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  dateHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  dateNavBtn: { width: 38, height: 38, borderRadius: 12, backgroundColor: palette.canvas, alignItems: 'center', justifyContent: 'center' },
  dateTitleBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: palette.mint },
  dateTitle: { color: palette.ink, fontSize: 15, fontWeight: '800' },
  weekRow: { flexDirection: 'row' },
  weekLabel: { flex: 1, textAlign: 'center', color: palette.muted, fontSize: 12, fontWeight: '700', paddingVertical: 4 },
  dayCell: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 10, margin: 1 },
  dayCellToday: { borderWidth: 1, borderColor: palette.green },
  dayCellActive: { backgroundColor: palette.green },
  dayText: { color: palette.ink, fontSize: 14, fontWeight: '600' },
  dayTextToday: { color: palette.green, fontWeight: '800' },
  dayTextActive: { color: palette.white, fontWeight: '800' },
  yearGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 6 },
  yearCell: { width: '31%', flexGrow: 1, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: palette.canvas },
  dateFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16, borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 10, marginTop: 4 },
  dateFooterBtn: { paddingVertical: 4, paddingHorizontal: 4 },
});

export function today() {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map((part) => parts.find(({ type }) => type === part)?.value).join('-');
}

export type ScreenActions = { token: string; busy: boolean; run: (action: () => Promise<void>) => Promise<void> };
