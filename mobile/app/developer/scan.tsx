import { router, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { canScan, Scanner } from '@/components/developer/scanner';
import { ScanFrame } from '@/components/developer/scan-frame';
import { goBack, PlainScreen } from '@/components/gallery/plain-screen';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Spacing, Typography } from '@/constants/theme';
import { readCode } from '@/data/creations/codes';
import { t } from '@/i18n';

/** A code from a computer, seen by the camera or typed. */
export default function ScanScreen() {
  return <DevGate><Scan /></DevGate>;
}

function Scan() {
  const [typing, setTyping] = useState(!canScan);
  const route = useRef<string | null>(null);
  // The page it leads to takes the place of this one: going back is not to the camera.
  const go = () => {
    if (route.current) router.replace(route.current as Href);
  };
  const heard = (text: string): boolean => {
    const code = readCode(text);
    if ('wrong' in code) return false;
    route.current = code.route;
    return true;
  };
  if (!typing) return <Scanner onCode={heard} onGo={go} onType={() => setTyping(true)} onClose={goBack} />;
  return <Typed onCode={(text) => (heard(text) ? (go(), true) : false)} onScan={canScan ? () => setTyping(false) : undefined} />;
}

function Typed({ onCode, onScan }: { onCode: (text: string) => boolean; onScan?: () => void }) {
  const c = useTable();
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);
  const send = () => setWrong(!onCode(text));
  return (
    <PlainScreen
      title={t('developer.scan')}
      foot={
        <>
          <TableButton tone="main" label={t('developer.scan_go')} disabled={!text.trim()} onPress={send} />
          {onScan ? <TableButton label={t('developer.scan_back')} onPress={onScan} /> : null}
        </>
      }
    >
      <View style={styles.top}>
        <ScanFrame size={104} color={c.text} />
        <Text style={[Typography.body, styles.middle, { color: c.soft }]}>{t('developer.type_body')}</Text>
      </View>
      <TextField
        label={t('developer.type_label')}
        value={text}
        onChangeText={(v) => {
          setWrong(false);
          setText(v);
        }}
        onSubmitEditing={send}
        autoFocus={Platform.OS !== 'web'}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        placeholder="K7QD-93FM"
        maxLength={600}
        error={wrong ? t('developer.type_wrong') : undefined}
      />
    </PlainScreen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: Spacing.lg, paddingTop: Spacing.md },
  middle: { textAlign: 'center', maxWidth: 360 },
});
