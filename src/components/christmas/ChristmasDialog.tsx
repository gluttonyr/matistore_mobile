import { shareApp } from '@/components/referral/referralUi';
import { Colors } from '@/constants/colors';
import { referralService } from '@/data_api/services/referralService';
import { useAuth } from '@/hooks/useAuth';
import { isChristmasDialogSeen, markChristmasDialogSeen } from '@/storage/christmasDialogSeen';
import { Asset } from 'expo-asset';
import { Share2, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo, Animated, Easing, Image, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions,
  type NativeScrollEvent, type NativeSyntheticEvent, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Flake, PREVIEW, useChristmasTheme } from './Christmas';

// Christmas greeting: three posters to swipe, shown once per user on the first arrival on the home.
// A poster (4:5) is a stack of layers, so the ball can swing on its string and the tag can dangle.

const TEXTS = require('../../../assets/noel/textes.png');
const BALL = require('../../../assets/noel/ballon.png');
const TAG = require('../../../assets/noel/etiquette.png');
const SLIDES = [
  { background: require('../../../assets/noel/fond-motifs.jpg'), flakes: 8 },
  { background: require('../../../assets/noel/fond-neige.jpg'), flakes: 18 },
  { background: require('../../../assets/noel/fond-diagonales.jpg'), flakes: 8 },
];
const LAST = SLIDES.length - 1;
const GAP = 14;
const AUTO_MS = 5500;
/** Home first, then the dialog. */
const OPEN_DELAY_MS = 700;
/** The posters speak of the New Year to come: nothing to say outside December. */
const isDecember = () => new Date().getMonth() === 11;

/** Shows the dialog when it has to, then calls onDone (also when there is nothing to show). */
export function ChristmasDialog({ onDone }: { onDone: () => void }) {
  const { user, isAuthenticated, authReady } = useAuth();
  const { on, settled } = useChristmasTheme();
  const [visible, setVisible] = useState(false);
  const decided = useRef(false);
  const userId = user?.trackingId;

  useEffect(() => {
    if (decided.current || !settled || !authReady) return;
    if (!PREVIEW && (!isAuthenticated || !userId)) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const show = PREVIEW || (on && isDecember() && !!userId && !(await isChristmasDialogSeen(userId)));
        if (show) {
          // Every layer ready first, so the poster never appears in pieces.
          await Asset.loadAsync([TEXTS, BALL, TAG, ...SLIDES.map((s) => s.background)]);
        }
        if (cancelled) return;
        decided.current = true;
        if (!show) { onDone(); return; }
        setVisible(true);
        if (userId && !PREVIEW) await markChristmasDialogSeen(userId);
      } catch {
        // Pictures or storage unavailable: skip it this time.
        if (cancelled || decided.current) return;
        decided.current = true;
        onDone();
      }
    }, OPEN_DELAY_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [authReady, isAuthenticated, on, onDone, settled, userId]);

  const close = useCallback(() => { setVisible(false); onDone(); }, [onDone]);

  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <Posters firstName={user?.prenom} onClose={close} />
    </Modal>
  );
}

function Posters({ firstName, onClose }: { firstName?: string; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scroller = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [calm, setCalm] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  // The poster takes all the room left by the close button (above) and the message and buttons (below).
  const room = height - insets.top - insets.bottom - 64 - 128;
  const posterW = Math.round(Math.max(180, Math.min(width * 0.9, room * 0.8, 600)));
  const step = posterW + GAP;

  const messages = [
    firstName ? `Joyeux Noël, ${firstName} !` : 'Joyeux Noël !',
    'Merci à tous nos clients fidèles.',
    'Plus vous partagez, plus il y aura de surprises pour la bonne année !',
  ];

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setCalm).catch(() => {});
    // Known before the tap: browsers refuse to share after a network wait.
    referralService.getMe().then((me) => setCode(me.code)).catch(() => {});
  }, []);

  const goTo = useCallback((i: number, animated = true) => {
    scroller.current?.scrollTo({ x: i * step, animated });
  }, [step]);

  // Moves on by itself until the user takes over.
  useEffect(() => {
    if (!auto || calm || index >= LAST) return;
    const timer = setTimeout(() => goTo(index + 1), AUTO_MS);
    return () => clearTimeout(timer);
  }, [auto, calm, goTo, index]);

  // Window resized or phone turned: stay on the same poster.
  const indexRef = useRef(index);
  useEffect(() => { indexRef.current = index; }, [index]);
  useEffect(() => { goTo(indexRef.current, false); }, [goTo]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.min(LAST, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / step)));
    if (next !== index) setIndex(next);
  };
  const takeOver = () => setAuto(false);
  const press = (i: number) => { takeOver(); goTo(i, !calm); };

  return (
    <View style={[s.backdrop, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <TouchableOpacity
        style={[s.close, { top: insets.top + 10 }]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Fermer"
      >
        <X color={Colors.white} size={22} strokeWidth={2.4} />
      </TouchableOpacity>

      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[s.scroller, { height: posterW * 1.25 }, WEB_SNAP]}
        contentContainerStyle={{ paddingHorizontal: (width - posterW) / 2, gap: GAP }}
        snapToInterval={step}
        disableIntervalMomentum
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        onTouchStart={takeOver}
        {...WEB_WHEEL(takeOver)}
      >
        {SLIDES.map((slide, i) => (
          <View key={i} style={WEB_SNAP_CHILD}>
            <Poster slide={slide} width={posterW} active={i === index} calm={calm} label={`Affiche ${i + 1} sur ${SLIDES.length}`} />
          </View>
        ))}
      </ScrollView>

      <Text style={s.message} accessibilityLiveRegion="polite">{messages[index]}</Text>

      <View style={s.actions}>
        <View style={s.dots}>
          {SLIDES.map((_, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => press(i)}
              hitSlop={{ top: 16, bottom: 16, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel={`Voir l’affiche ${i + 1}`}
              accessibilityState={{ selected: i === index }}
              style={[s.dot, i === index && s.dotOn]}
            />
          ))}
        </View>
        <TouchableOpacity
          style={s.share}
          onPress={() => { takeOver(); void shareApp(code); }}
          accessibilityRole="button"
          accessibilityLabel="Partager l’application"
        >
          <Share2 color={Colors.primaryGreen} size={21} strokeWidth={2.3} />
        </TouchableOpacity>
        <TouchableOpacity
          style={s.next}
          onPress={() => (index < LAST ? press(index + 1) : onClose())}
          activeOpacity={0.85}
          accessibilityRole="button"
        >
          <Text style={s.nextText}>{index < LAST ? 'Suivant' : 'Merci !'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function Poster({ slide, width, active, calm, label }: {
  slide: (typeof SLIDES)[number]; width: number; active: boolean; calm: boolean; label: string;
}) {
  const height = width * 1.25;
  const focus = useRef(new Animated.Value(active ? 1 : 0)).current;
  const pan = useRef(new Animated.Value(0)).current;
  const drop = useRef(new Animated.Value(active ? 0 : 1)).current;
  const tag = useRef(new Animated.Value(active ? 0 : 1)).current;
  const swing = useRef(new Animated.Value(0)).current;
  const dangle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(focus, { toValue: active ? 1 : 0, duration: calm ? 0 : 350, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [active, calm, focus]);

  // The poster in front plays its entrance, then keeps moving gently; the others stay still.
  useEffect(() => {
    if (!active || calm) {
      [drop, tag].forEach((v) => v.setValue(1));
      [pan, swing, dangle].forEach((v) => v.setValue(0));
      return;
    }
    [drop, tag, pan, swing, dangle].forEach((v) => v.setValue(0));
    const sway = (v: Animated.Value, duration: number) => Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration, easing: Easing.out(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: -1, duration: duration * 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration, easing: Easing.in(Easing.sin), useNativeDriver: true }),
    ]));
    const loops = [
      sway(swing, 850),
      sway(dangle, 700),
      Animated.loop(Animated.sequence([
        Animated.timing(pan, { toValue: 1, duration: 12000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pan, { toValue: 0, duration: 12000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])),
    ];
    const entrance = Animated.stagger(550, [
      // Bounces upwards only: going below its place would show the end of the string.
      Animated.timing(drop, { toValue: 1, duration: 1200, easing: Easing.bounce, useNativeDriver: true }),
      Animated.spring(tag, { toValue: 1, tension: 70, friction: 6, useNativeDriver: true }),
    ]);
    entrance.start();
    loops.forEach((l) => l.start());
    return () => { entrance.stop(); loops.forEach((l) => l.stop()); };
  }, [active, calm, dangle, drop, pan, swing, tag]);

  const flakes = useMemo(() => Array.from({ length: slide.flakes }, (_, i) => {
    const r = (n: number) => { const x = Math.sin((i + 1) * n) * 43758.5453; return x - Math.floor(x); };
    return { key: i, x: r(12.9898) * width, size: 3 + r(78.233) * 5, duration: 5000 + r(37.719) * 5000, delay: r(93.989) * 4000, drift: 6 + r(15.17) * 12 };
  }), [slide.flakes, width]);

  const degrees = (v: Animated.Value, max: number) => v.interpolate({ inputRange: [-1, 1], outputRange: [`${-max}deg`, `${max}deg`] });

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${label}. MatiStore vous souhaite un joyeux Noël et remercie ses clients fidèles. Partagez, de grandes surprises vous attendent.`}
      style={[s.poster, {
        width, height,
        opacity: focus.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
        transform: [{ scale: focus.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
      }]}
    >
      <Animated.Image
        source={slide.background}
        style={{ position: 'absolute', width, height, transform: [{ scale: pan.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.12] }) }] }}
      />
      <Image source={TEXTS} style={{ position: 'absolute', width, height }} />
      {/* Ball: right half of the poster, hung from the top edge. */}
      <Animated.Image
        source={BALL}
        style={{
          position: 'absolute', left: width * 0.5, top: 0, width: width * 0.5, height: height * 0.56, transformOrigin: '47.8% 0%',
          transform: [
            { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-height * 0.56, 0] }) },
            { rotate: degrees(swing, 3.2) },
          ],
        }}
      />
      {/* Tag: turns around its eyelet. */}
      <Animated.Image
        source={TAG}
        style={{
          position: 'absolute', left: (width * 720) / 1080, top: (height * 700) / 1350, width: width / 3, height: height * 0.24, transformOrigin: '48% 22%',
          transform: [{ scale: tag }, { rotate: degrees(dangle, 3) }],
        }}
      />
      {active && !calm && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {flakes.map(({ key, ...f }) => <Flake key={key} {...f} height={height} />)}
        </View>
      )}
    </Animated.View>
  );
}

// React Native Web has no snapToInterval: the browser's own snapping does it.
const WEB_SNAP = (Platform.OS === 'web' ? { scrollSnapType: 'x mandatory' } : null) as ViewStyle | null;
const WEB_SNAP_CHILD = (Platform.OS === 'web' ? { scrollSnapAlign: 'center' } : null) as ViewStyle | null;
const WEB_WHEEL = (handler: () => void) => (Platform.OS === 'web' ? { onWheel: handler } : {});

const s = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.88)' },
  close: { position: 'absolute', right: 14, zIndex: 2, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  scroller: { flexGrow: 0, width: '100%', marginTop: 44 },
  poster: { borderRadius: 22, overflow: 'hidden', backgroundColor: Colors.primaryGreen },
  message: { minHeight: 44, marginTop: 14, paddingHorizontal: 24, maxWidth: 460, color: Colors.white, fontSize: 16, lineHeight: 22, fontWeight: '700', textAlign: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 8 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 7, marginRight: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotOn: { width: 26, backgroundColor: Colors.primaryGreen },
  share: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(125,255,42,0.55)', backgroundColor: 'rgba(125,255,42,0.1)' },
  next: { height: 48, minWidth: 118, paddingHorizontal: 24, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryGreen },
  nextText: { color: '#050505', fontSize: 16, fontWeight: '800' },
});
