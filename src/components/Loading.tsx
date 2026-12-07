import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';

export function LoadingView({ label = 'Загружаем прогресс…' }: { label?: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.logo}>StudyLock</Text>
      <ActivityIndicator color={colors.accent} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  logo: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -1,
  },
  label: {
    color: colors.muted,
    fontSize: 13,
  },
});
