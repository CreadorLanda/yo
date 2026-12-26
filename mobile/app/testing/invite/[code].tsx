import { useLocalSearchParams } from 'expo-router';

import { TestPage } from '@/components/testing/test-page';

/** From a link that a creator sent. It runs nothing: it says what it is, whose, and what will be known of whoever says yes. */
export default function InvitationScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <TestPage key={code} code={code} />;
}
