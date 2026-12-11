import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, type TextInputProps, useWindowDimensions, View } from 'react-native';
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

export const styles = StyleSheet.create({
  loading: { flex: 1 },
  page: { flex: 1, backgroundColor: '#f2f7f4' },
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
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#e3f5ef',
    borderWidth: 1, borderColor: '#d3ebe4', borderRadius: 22, padding: 15 },
  sectionCompact: { padding: 8, borderRadius: 16, gap: 8 },
  sectionIcon: { backgroundColor: '#f7fdfb', alignItems: 'center', justifyContent: 'center', width: 49, height: 49, borderRadius: 15 },
  headerText: { flex: 1, minWidth: 0, gap: 4 },
  panelTitle: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 3 },
  panelIcon: { backgroundColor: palette.mint, alignItems: 'center', justifyContent: 'center', width: 39, height: 39, borderRadius: 11 },
  empty: { alignItems: 'center', gap: 9, backgroundColor: '#eef7f3', borderRadius: 17, padding: 16 },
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
});

export function today() {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map((part) => parts.find(({ type }) => type === part)?.value).join('-');
}

export type ScreenActions = { token: string; busy: boolean; run: (action: () => Promise<void>) => Promise<void> };
