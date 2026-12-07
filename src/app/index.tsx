import { Redirect } from 'expo-router';
import { useApp } from '@/context/AppContext';
import { LoadingView } from '@/components/Loading';

export default function Index() {
  const { hydrated, state } = useApp();

  if (!hydrated) return <LoadingView />;
  if (!state.profile) return <Redirect href="/onboarding" />;
  if (!state.placement) return <Redirect href="/placement" />;
  if (state.lockUntil) return <Redirect href="/locked" />;
  return <Redirect href="/(tabs)" />;
}
