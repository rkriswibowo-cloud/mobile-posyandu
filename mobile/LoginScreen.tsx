import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { BrandImage, Icon, palette } from './ui';
import { defaultBranding, type Branding } from './api';

const ink = palette.ink;
const fieldColor = '#506475';

export function LoginScreen({ username, password, busy, onUsername, onPassword, onSubmit, feedback, logo, branding }: {
  username: string; password: string; busy: boolean;
  onUsername: (value: string) => void; onPassword: (value: string) => void;
  onSubmit: () => void; feedback: ReactNode; logo?: string; branding: Branding;
}) {
  const { width, height } = useWindowDimensions();
  const [visible, setVisible] = useState(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const ready = !busy && !!username.trim() && !!password;
  const imageHeight = Math.min(Math.min(width, 460) * 0.66, height < 620 ? 190 : 280);

  return <>
    <View style={login.brand}>
      <View style={login.wordmark}>
        <View style={login.logo}>
          <BrandImage
            uri={logo}
            size={62}
            fallback={<Image accessible={false} source={require('./assets/posyandu-logo.png')} resizeMode="contain" style={{ width: 62, height: 62, borderRadius: 14 }} />}
          />
        </View>
        <View style={login.brandText} accessibilityRole="header" accessible accessibilityLabel={branding.app_name}>
          <Text style={login.brandName}>{branding.app_name === defaultBranding.app_name ? 'Smart\nPosyandu' : branding.app_name}</Text>
        </View>
      </View>
      <Text style={login.tagline}>Layanan kesehatan ibu, bayi, dan balita</Text>
    </View>
    <Image accessible={false} source={require('./assets/login-posyandu.png')} resizeMode="cover"
      style={[login.illustration, { height: imageHeight }]} />
    <View style={login.sheet}>
      <View pointerEvents="none" style={login.waveLeft} />
      <View pointerEvents="none" style={login.waveRight} />
      <View style={login.form}>
        <View style={login.heading}>
          <Text accessibilityRole="header" style={login.title}>Masuk ke Akun</Text>
          <Text style={login.subtitle}>Akses layanan {branding.app_name}</Text>
        </View>
        {feedback}
        <View style={login.inputShell}>
          <View style={login.leading}><Icon name="person-outline" size={19} color={fieldColor} /></View>
          <TextInput accessibilityLabel="Nama pengguna" placeholder="Nama pengguna" placeholderTextColor={fieldColor}
            style={login.input} autoCapitalize="none" autoCorrect={false} autoComplete="username"
            editable={!busy} value={username} onChangeText={onUsername} returnKeyType="next"
            onSubmitEditing={() => passwordInput.current?.focus()} />
        </View>
        <View style={login.inputShell}>
          <View style={login.leading}><Icon name="lock-closed-outline" size={19} color={fieldColor} /></View>
          <TextInput ref={passwordInput} accessibilityLabel="Kata sandi" placeholder="Kata sandi" placeholderTextColor={fieldColor}
            style={login.input} secureTextEntry={!visible} autoCapitalize="none" autoComplete="current-password"
            editable={!busy} value={password} onChangeText={onPassword} returnKeyType="go"
            onSubmitEditing={() => { if (ready) onSubmit(); }} />
          <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            style={login.trailing} onPress={() => setVisible(!visible)}>
            <Icon name={visible ? 'eye-off-outline' : 'eye-outline'} size={21} color={fieldColor} />
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ready, busy }} disabled={!ready} onPress={onSubmit}
          style={({ pressed }) => [login.submit, !ready && login.inactive, pressed && login.pressed]}>
          {busy ? <ActivityIndicator color="#fff" /> : <Icon name="log-in-outline" size={22} color="#fff" />}
          <Text style={login.submitText}>{busy ? 'Memproses…' : 'Masuk'}</Text>
        </Pressable>
        <Text style={login.help}>Belum punya akun atau lupa kata sandi? Hubungi petugas posyandu.</Text>
      </View>
      {(!!branding.developed_by || !!branding.used_by) && (
        <View style={login.footer}>
          {!!branding.developed_by && <Text style={login.footerText}>Dikembangkan oleh {branding.developed_by}</Text>}
          {!!branding.used_by && <Text style={login.footerText}>Dipakai oleh {branding.used_by}</Text>}
        </View>
      )}
    </View>
  </>;
}

const login = StyleSheet.create({
  brand: { backgroundColor: '#eaf8f8', alignItems: 'center', gap: 7, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12 },
  wordmark: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', gap: 11 },
  logo: { width: 62, height: 62, alignItems: 'center', justifyContent: 'center' },
  logoHeart: { position: 'absolute', left: 20, top: 27 },
  brandText: { flexShrink: 1 },
  brandName: { color: ink, fontSize: 27, lineHeight: 28, fontWeight: '900', letterSpacing: -0.75, includeFontPadding: false },
  tagline: { color: ink, fontSize: 13, textAlign: 'center', fontWeight: '500' },
  illustration: { width: '100%', backgroundColor: '#d9f3ee' },
  sheet: { flexGrow: 1, justifyContent: 'space-between', marginTop: -27, borderTopLeftRadius: 34, borderTopRightRadius: 34, backgroundColor: '#fbfdfd', overflow: 'hidden' },
  form: { width: '100%', maxWidth: 420, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 23, paddingBottom: 24, gap: 12 },
  heading: { alignItems: 'center', gap: 4, marginBottom: 6 },
  title: { color: ink, fontSize: 25, fontWeight: '900', letterSpacing: -0.45, textAlign: 'center' },
  subtitle: { color: '#344e57', fontSize: 14, textAlign: 'center' },
  inputShell: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f3f7f9', borderColor: '#d1dce2',
    borderWidth: 1, borderRadius: 30, minHeight: 50, paddingRight: 5 },
  leading: { width: 43, alignItems: 'center', justifyContent: 'center' },
  trailing: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  input: { color: ink, flex: 1, minWidth: 0, minHeight: 48, fontSize: 15, paddingVertical: 9, paddingHorizontal: 0 },
  submit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderRadius: 28,
    backgroundColor: palette.green, minHeight: 50, paddingHorizontal: 16, paddingVertical: 11, marginTop: 5 },
  submitText: { color: '#fff', fontSize: 16, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  inactive: { backgroundColor: '#527766' },
  pressed: { backgroundColor: palette.forest },
  help: { color: '#344e57', fontSize: 13, lineHeight: 19, textAlign: 'center', paddingHorizontal: 8 },
  footer: { width: '100%', maxWidth: 420, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 18, gap: 2, alignItems: 'center' },
  footerText: { color: '#506475', fontSize: 12, lineHeight: 17, textAlign: 'center', fontWeight: '500' },
  waveLeft: { position: 'absolute', left: -118, bottom: -105, width: 360, height: 152, transform: [{ rotate: '15deg' }],
    borderRadius: 100, backgroundColor: palette.mint },
  waveRight: { position: 'absolute', right: -137, bottom: -100, width: 385, height: 151, transform: [{ rotate: '-18deg' }],
    borderRadius: 100, backgroundColor: '#bde8e5' },
});
