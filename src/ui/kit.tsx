/** Small cartoon-style UI kit: chunky outlined panels with hard drop shadows. */
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleProp, StyleSheet, Text, TextProps, View, ViewStyle, Easing, Dimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { C, F } from './theme';

export function Txt({ style, ...rest }: TextProps) {
  return <Text {...rest} style={[{ fontFamily: F.body, color: C.ink, fontSize: 15 }, style]} />;
}

export function Title({ style, ...rest }: TextProps) {
  return <Text {...rest} style={[{ fontFamily: F.title, color: C.ink, fontSize: 30, letterSpacing: 1 }, style]} />;
}

export function Panel({ children, style, color = C.paper }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; color?: string }) {
  return (
    <View style={[styles.panelWrap, style]}>
      <View style={styles.shadow} />
      <View style={[styles.panel, { backgroundColor: color }]}>{children}</View>
    </View>
  );
}

export function Btn({
  label, onPress, color = C.yellow, disabled, small, style, textColor = C.ink,
}: {
  label: string; onPress: () => void; color?: string; disabled?: boolean; small?: boolean;
  style?: StyleProp<ViewStyle>; textColor?: string;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      style={[{ opacity: disabled ? 0.45 : 1 }, style]}
    >
      {({ pressed }) => (
        <View style={{ paddingBottom: 4 }}>
          <View style={[styles.btnShadow, { borderRadius: small ? 12 : 16 }]} />
          <View
            style={[
              styles.btn,
              {
                backgroundColor: color,
                transform: [{ translateY: pressed && !disabled ? 3 : 0 }],
                paddingVertical: small ? 6 : 12,
                paddingHorizontal: small ? 10 : 18,
                borderRadius: small ? 12 : 16,
              },
            ]}
          >
            <Text style={{ fontFamily: F.bold, fontSize: small ? 14 : 18, color: textColor, textAlign: 'center' }}>{label}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function Chip({ label, active, onPress, color = C.yellow }: { label: string; active?: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, { backgroundColor: active ? color : C.paper }]}>
      <Text style={{ fontFamily: F.semi, fontSize: 13, color: C.ink }}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function ProgressBar({ value, max, color = C.green }: { value: number; max: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  return (
    <View style={styles.barOuter}>
      <View style={{ width: `${pct * 100}%`, backgroundColor: color, height: '100%', borderRadius: 8 }} />
    </View>
  );
}

/** Pick a stake without a keyboard: -, +, and quick % buttons. */
export function StakePicker({ value, max, onChange }: { value: number; max: number; onChange: (v: number) => void }) {
  const step = niceStep(max);
  const set = (v: number) => onChange(Math.max(0, Math.min(Math.floor(max), Math.round(v))));
  return (
    <View>
      <Row style={{ justifyContent: 'space-between' }}>
        <Btn small label="−" onPress={() => set(value - step)} color={C.paper} />
        <Txt style={{ fontFamily: F.bold, fontSize: 22 }}>${Math.round(value).toLocaleString('en-US')}</Txt>
        <Btn small label="+" onPress={() => set(value + step)} color={C.paper} />
      </Row>
      <Row style={{ justifyContent: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
        {[0.1, 0.25, 0.5, 1].map((f) => (
          <Chip key={f} label={f === 1 ? 'ALL IN' : `${f * 100}%`} onPress={() => set(max * f)} />
        ))}
      </Row>
    </View>
  );
}

function niceStep(max: number) {
  const raw = Math.max(1, max / 20);
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const m of [1, 2, 5, 10]) if (m * pow >= raw) return m * pow;
  return 10 * pow;
}

/** A friendly message that slides in and fades out. */
export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!message) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    anim.setValue(0);
    Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(anim, { toValue: 0, duration: 250, useNativeDriver: true }),
    ]).start(() => onDone());
  }, [message]);
  if (!message) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.toast, { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }] }]}
    >
      <Txt style={{ fontFamily: F.semi, textAlign: 'center' }}>{message}</Txt>
    </Animated.View>
  );
}

/** Falling emoji confetti for celebrations. */
export function Confetti({ emojis = ['💵', '🎉', '⭐', '💰', '🪙'] }: { emojis?: string[] }) {
  const { width, height } = Dimensions.get('window');
  const pieces = useRef(
    Array.from({ length: 22 }, (_, i) => ({
      x: Math.random() * width,
      delay: Math.random() * 700,
      emoji: emojis[i % emojis.length],
      anim: new Animated.Value(0),
      spin: Math.random() > 0.5 ? 1 : -1,
    })),
  ).current;
  useEffect(() => {
    pieces.forEach((p) =>
      Animated.timing(p.anim, { toValue: 1, duration: 2200, delay: p.delay, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(),
    );
  }, []);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.Text
          key={i}
          style={{
            position: 'absolute',
            left: p.x,
            top: -40,
            fontSize: 26,
            transform: [
              { translateY: p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, height + 80] }) },
              { rotate: p.anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin * 540}deg`] }) },
            ],
          }}
        >
          {p.emoji}
        </Animated.Text>
      ))}
    </View>
  );
}

/** A gentle bounce for big headline elements. */
export function Bounce({ children }: { children: React.ReactNode }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(anim, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={{ transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panelWrap: { marginBottom: 14 },
  shadow: { position: 'absolute', top: 5, left: 5, right: -5, bottom: -5, backgroundColor: C.ink, borderRadius: 20 },
  panel: { borderWidth: 3, borderColor: C.ink, borderRadius: 20, padding: 14 },
  btnShadow: { position: 'absolute', top: 4, left: 0, right: 0, bottom: 0, backgroundColor: C.ink },
  btn: { borderWidth: 3, borderColor: C.ink },
  chip: { borderWidth: 2, borderColor: C.ink, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  barOuter: { height: 14, borderWidth: 2, borderColor: C.ink, borderRadius: 9, backgroundColor: C.paper, overflow: 'hidden' },
  toast: {
    position: 'absolute', top: 60, left: 20, right: 20, backgroundColor: C.yellow, borderWidth: 3, borderColor: C.ink,
    borderRadius: 16, padding: 12, zIndex: 100,
  },
});
