import { Redirect, Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../../lib/session';
import { Loading, useTheme } from '../../components/ui';

const icon = (name: ComponentProps<typeof Ionicons>['name']) => function TabIcon({ focused }: { focused: boolean }) {
  const { colors } = useTheme();
  return <View aria-hidden style={[tabStyles.icon, focused && { backgroundColor: colors.tint }]}>
    <Ionicons name={name} color={focused ? colors.green : colors.muted} size={20} />
  </View>;
};
const tabStyles = StyleSheet.create({ icon: { width: 38, height: 27, borderRadius: 9, alignItems: 'center', justifyContent: 'center' } });
export default function AppLayout() {
  const { user, loading } = useSession();
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  if (loading) return <Loading />;
  if (!user) return <Redirect href="/" />;
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.green, tabBarInactiveTintColor: colors.muted,
    tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line, height: 59 + bottom, paddingTop: 5, paddingBottom: Math.max(5, bottom) },
    tabBarLabelPosition: 'below-icon', tabBarLabelStyle: { fontSize: 10, fontWeight: '600' } }}>
    <Tabs.Screen name="home" options={{ title: 'Início', tabBarIcon: icon('home-outline') }} />
    <Tabs.Screen name="training" options={{ title: 'Treino', tabBarIcon: icon('barbell-outline') }} />
    <Tabs.Screen name="nutrition" options={{ title: 'Dieta', tabBarIcon: icon('restaurant-outline') }} />
    <Tabs.Screen name="progress" options={{ title: 'Evolução', tabBarIcon: icon('trending-up-outline') }} />
    <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: icon('person-circle-outline') }} />
    <Tabs.Screen name="settings" options={{ title: 'Ajustes', tabBarAccessibilityLabel: 'Configurações', tabBarIcon: icon('settings-outline') }} />
  </Tabs>;
}
