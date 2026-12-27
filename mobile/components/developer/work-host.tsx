import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Findings } from '@/components/developer/findings';
import { FramesView } from '@/components/developer/frames-view';
import { KeptView } from '@/components/developer/kept-view';
import { MayView } from '@/components/developer/may-view';
import { modRunsHow, ModRunsView, useModRuns } from '@/components/developer/mod-runs';
import { RoomView } from '@/components/developer/room-view';
import { ToolsPill } from '@/components/developer/tools-pill';
import { ToolsSheet, type ToolPage } from '@/components/developer/tools-sheet';
import { Spacing } from '@/constants/theme';
import { hearProbe, openAnew, useOpenTools, type Tools } from '@/data/creations/tools';
import { onModLog } from '@/data/mods/watch';
import { t } from '@/i18n';

/** Over any screen, while something is open from a computer: how it runs, and all the tools at a touch. */
export function WorkHost() {
  const tools = useOpenTools();
  return tools ? <Over key={tools.session} tools={tools} /> : null;
}

/** An iPhone opens no sheet while another is still leaving. */
const AFTER_MS = Platform.OS === 'ios' ? 420 : 0;

function Over({ tools }: { tools: Tools }) {
  const [up, setUp] = useState(false);
  const { it, kind } = tools.open;
  // What a mod says comes by the crew that runs it, wherever it is on the screen.
  useEffect(() => onModLog((id, line) => hearProbe(id, { type: 'log', level: line.level, text: line.text })), []);
  const runs = useModRuns(kind === 'mod' ? it.id : null);
  const health = kind === 'mod' ? modRunsHow(runs) : tools.health;

  const size = it.size;
  const pages: ToolPage[] = [
    ...(kind === 'game' ? [{ id: 'frames', label: t('developer.frames'), body: <FramesView tools={tools} size={size} /> }] : []),
    ...(kind === 'game' ? [{ id: 'room', label: t('developer.room'), body: <RoomView id={it.id} asks={it.permissions.includes('rooms')} /> }] : []),
    ...(kind === 'mod' ? [{ id: 'frames', label: t('developer.frames'), body: <ModRunsView id={it.id} size={size} /> }] : []),
    ...(kind === 'game' || kind === 'mod' ? [{ id: 'kept', label: t('developer.kept'), body: <KeptView kind={kind} id={it.id} onEmptied={openAnew} /> }] : []),
    ...(tools.findings.length ? [{ id: 'check', label: t('developer.check'), body: <View style={styles.found}><Findings all={tools.findings} /></View> }] : []),
    ...(it.permissions.length ? [{ id: 'may', label: t('developer.may'), body: <MayView id={it.id} creation={tools.creation} onSheet={() => setTimeout(() => setUp(false), AFTER_MS)} /> }] : []),
  ];
  return (
    <>
      <ToolsPill tools={tools} health={health} onOpen={() => setUp(true)} />
      <ToolsSheet visible={up} onClose={() => setUp(false)} name={it.name} tools={tools} pages={pages} />
    </>
  );
}

const styles = StyleSheet.create({ found: { gap: Spacing.xl } });
