import { useLocalSearchParams } from 'expo-router';

import { TestPage } from '@/components/testing/test-page';

/** Something this person tests, or was asked by name to test. */
export default function TestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <TestPage key={id} id={id} />;
}
