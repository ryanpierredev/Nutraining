import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from './ui';

const artwork = {
  workout: { source: require('../../assets/features/workout.jpg'), icon: 'barbell-outline' },
  nutrition: { source: require('../../assets/features/nutrition.jpg'), icon: 'restaurant-outline' },
  progress: { source: require('../../assets/features/progress.jpg'), icon: 'trending-up-outline' },
} as const;

type Feature = keyof typeof artwork;

export function FeaturePortrait({ feature }: { feature: Feature }) {
  const { colors } = useTheme();
  return <Image source={artwork[feature].source} resizeMode="cover" aria-hidden
    style={[artStyles.portrait, { backgroundColor: colors.tint, borderColor: colors.line }]} />;
}

export function FeatureCard({ feature, title, detail, onPress }: { feature: Feature; title: string; detail: string; onPress: () => void }) {
  const { colors } = useTheme();
  const { source, icon } = artwork[feature];
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${detail}`} onPress={onPress}
    style={({ pressed }) => [artStyles.card, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.72 : 1 }]}>
    <View style={artStyles.cover} aria-hidden>
      <Image source={source} resizeMode="cover" style={artStyles.image} />
      <View style={artStyles.badge}><Ionicons name={icon} size={19} color="#d1f3ab" /></View>
    </View>
    <View style={artStyles.body}>
      <View style={artStyles.labelRow}>
        <Text style={[artStyles.label, { color: colors.ink }]}>{title}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.green} />
      </View>
      <Text numberOfLines={2} style={[artStyles.detail, { color: colors.muted }]}>{detail}</Text>
    </View>
  </Pressable>;
}

const artStyles = StyleSheet.create({
  portrait: { width: 74, height: 74, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth },
  card: { flex: 1, minWidth: 0, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  cover: { height: 114, backgroundColor: '#1b2921', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  badge: { position: 'absolute', left: 10, bottom: 10, width: 33, height: 33, borderRadius: 11,
    backgroundColor: 'rgba(16, 23, 21, 0.92)', alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 12, paddingVertical: 11, gap: 3 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  label: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  detail: { fontSize: 13, lineHeight: 18 },
});
