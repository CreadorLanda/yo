import { Redirect, useLocalSearchParams } from 'expo-router';

/** `zwosocial://a/<token>`: an anonymous group invite link (#514). */
export default function AnonInviteLink() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <Redirect href={{ pathname: '/anon/join', params: { token } }} />;
}
