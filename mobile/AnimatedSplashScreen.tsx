import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { StatusBar } from 'expo-status-bar';

/** Rasio asli aset Lottie Smart Posyandu (720 x 1280). */
const ANIMATION_ASPECT_RATIO = 720 / 1280;
const ANIMATION_SOURCE = require('./assets/animations/smart-posyandu-arrow-loading.json');
/** Durasi alami satu putaran animasi dalam milidetik, dihitung dari metadata Lottie. */
const NATURAL_DURATION_MS = ((ANIMATION_SOURCE.op - ANIMATION_SOURCE.ip) / ANIMATION_SOURCE.fr) * 1000;

export type AnimatedSplashScreenProps = {
  /** Bernilai true saat inisialisasi aplikasi (sesi, profil, role, konfigurasi) selesai. */
  done: boolean;
  /** Dipanggil setelah fade-out selesai agar splash dapat dilepas dari pohon render. */
  onFadeOutEnd?: () => void;
  /** Durasi satu putaran animasi dalam milidetik. Animasi diulang bila `done` belum true. */
  durationMs?: number;
  /** Warna latar belakang yang menyatu dengan latar animasi. */
  backgroundColor?: string;
};

/**
 * Splash screen animasi Lottie fullscreen.
 *
 * - Animasi diputar otomatis tanpa audio selama `durationMs` (5 detik).
 * - Bila inisialisasi belum selesai, animasi diulang sehingga tidak pernah macet di frame terakhir.
 * - Setelah animasi minimal satu putaran penuh dan `done` bernilai true, splash melakukan fade-out.
 */
export function AnimatedSplashScreen({
  done,
  onFadeOutEnd,
  durationMs = 5000,
  backgroundColor = '#016764',
}: AnimatedSplashScreenProps) {
  const { width, height } = useWindowDimensions();
  const opacity = useRef(new Animated.Value(1)).current;
  const lottie = useRef<LottieView>(null);
  const doneRef = useRef(done);
  const cycles = useRef(0);
  const exiting = useRef(false);
  const [exitReady, setExitReady] = useState(false);

  useEffect(() => {
    doneRef.current = done;
    // Inisialisasi selesai setelah minimal satu putaran animasi: keluar secepatnya.
    if (done && cycles.current > 0) setExitReady(true);
  }, [done]);

  useEffect(() => {
    if (!exitReady || exiting.current) return;
    exiting.current = true;
    Animated.timing(opacity, {
      toValue: 0,
      duration: 400,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onFadeOutEnd?.();
    });
  }, [exitReady, opacity, onFadeOutEnd]);

  function handleAnimationFinish() {
    cycles.current += 1;
    if (doneRef.current) {
      setExitReady(true);
    } else {
      // Inisialisasi masih berjalan: ulangi animasi 5 detik berikutnya.
      lottie.current?.play();
    }
  }

  // Ukuran responsif: memenuhi layar sambil mempertahankan rasio asli (tanpa cropping).
  const animationHeight = Math.min(height, width / ANIMATION_ASPECT_RATIO);
  const animationWidth = animationHeight * ANIMATION_ASPECT_RATIO;

  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Memuat Smart Posyandu"
      style={[styles.root, { backgroundColor, opacity }]}
    >
      <StatusBar style="light" />
      <View style={{ width: animationWidth, height: animationHeight }}>
        <LottieView
          ref={lottie}
          source={ANIMATION_SOURCE}
          autoPlay
          loop={false}
          speed={NATURAL_DURATION_MS / durationMs}
          onAnimationFinish={handleAnimationFinish}
          style={StyleSheet.absoluteFill}
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
