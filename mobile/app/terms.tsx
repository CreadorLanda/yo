import { router } from 'expo-router';

import { TermsReader } from '@/components/terms/terms-reader';

/** The Terms of Use, from Settings. */
export default function TermsScreen() {
  return <TermsReader onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />;
}
