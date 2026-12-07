import * as Haptics from 'expo-haptics';

export function tap(): void {
  void Haptics.selectionAsync().catch(() => {});
}

export function success(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function failure(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
}
