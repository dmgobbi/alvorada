import { Redirect } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { entryRoute } from '@/lib/entry';

export default function Index() {
  const onboarded = useAppStore((s) => s.onboarded);
  const paywallSeen = useAppStore((s) => s.paywallSeen);
  return <Redirect href={entryRoute({ onboarded, paywallSeen })} />;
}
