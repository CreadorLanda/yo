import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode, Ref } from 'react';
import { Pressable, View } from 'react-native';

import { COMPOSER_ROWS, COMPOSER_WEB, Frost } from '@/components/chat/frost';
import { FIELD_ID } from '@/components/chat/keyboard-lift';
import { threadStyles as styles } from '@/components/chat/thread-styles';
import { Pop } from '@/components/motion/pop';
import { AppIcon } from '@/components/ui/app-icon';
import { Text, TextInput, type TextInputHandle } from '@/components/ui/text';
import { answeringOf, sendOf } from '@/data/chat-wears';
import type { ReplyRef } from '@/data/mock';
import { withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Where a message is written, as in any chat: what can be attached in a circle
 * of its own, the field in a pill with the camera inside, and the way out on
 * the right. What is being answered or changed sits in the pill, over the words.
 */
export function ThreadComposer({
  inputRef,
  value,
  onChange,
  onSend,
  placeholder,
  ready = value.trim().length > 0,
  onCursor,
  onAttach,
  attaching,
  attachLabel,
  onCamera,
  reply,
  replyName,
  onDropReply,
  editing,
  above,
  children,
}: {
  inputRef?: Ref<TextInputHandle>;
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  placeholder: string;
  /** There is something to send: the words, unless told otherwise. */
  ready?: boolean;
  onCursor?: (at: number) => void;
  onAttach?: () => void;
  /** What can be attached is on the screen, and the same button puts it away. */
  attaching?: boolean;
  attachLabel?: string;
  onCamera?: () => void;
  reply?: ReplyRef | null;
  /** Whose words are answered. */
  replyName?: string;
  onDropReply?: () => void;
  /** Changes something already sent, and this leaves it as it was. */
  editing?: () => void;
  /** Over the row: a warning, what goes with the message. */
  above?: ReactNode;
  /** In the pill, beside the camera. */
  children?: ReactNode;
}) {
  const { colors, chat, layout, isDark } = useTheme();
  const sends = sendOf(chat, colors, layout);
  const answered = answeringOf(chat, colors);
  const ground = chat.inputBg || colors.surface;
  return (
    <>
      {above}
      <View style={styles.composerRow}>
        {onAttach ? (
          <View style={styles.composerCircle}>
            <Frost color={ground} dark={isDark} />
            <Pressable
              onPress={onAttach}
              style={({ pressed }) => [styles.composerCircleHit, pressed && styles.sendBtnPressed]}
              accessibilityRole="button"
              accessibilityLabel={attachLabel ?? t('chat.attach')}
              accessibilityState={attaching === undefined ? undefined : { expanded: attaching }}
            >
              <Ionicons name={attaching ? 'close' : 'add'} size={26} color={colors.text} />
            </Pressable>
          </View>
        ) : null}
        <View style={[styles.composer, { borderRadius: layout.inputRadius }]}>
          <Frost color={ground} dark={isDark} radius={layout.inputRadius} />
          {editing ? (
            <View style={[styles.replyBar, { backgroundColor: answered.ground }]}>
              <Ionicons name="create-outline" size={18} color={answered.accent} />
              <View style={styles.replyBarContent}>
                <Text style={[styles.replyBarName, { color: answered.accent }]} numberOfLines={1}>
                  {t('chat.editing')}
                </Text>
              </View>
              <Pressable onPress={editing} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('chat.cancel')}>
                <Ionicons name="close" size={18} color={answered.soft} />
              </Pressable>
            </View>
          ) : reply ? (
            <View style={[styles.replyBar, { backgroundColor: answered.ground }]}>
              <View style={[styles.replyBarStripe, { backgroundColor: answered.accent }]} />
              <View style={styles.replyBarContent}>
                <Text style={[styles.replyBarName, { color: answered.accent }]} numberOfLines={1}>
                  {reply.fromMe ? t('chat.you') : replyName ?? reply.senderName ?? ''}
                </Text>
                <View style={styles.replyBarLine}>
                  {reply.icon ? (
                    <Ionicons name={reply.icon as keyof typeof Ionicons.glyphMap} size={13} color={answered.soft} />
                  ) : null}
                  <Text style={[styles.replyBarText, { color: answered.soft }]} numberOfLines={1}>
                    {reply.text}
                  </Text>
                </View>
              </View>
              <Pressable onPress={onDropReply} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('chat.reply_cancel')}>
                <Ionicons name="close" size={18} color={answered.soft} />
              </Pressable>
            </View>
          ) : null}
          <View style={styles.composerField}>
            <TextInput
              ref={inputRef}
              nativeID={FIELD_ID}
              value={value}
              onChangeText={onChange}
              onSelectionChange={onCursor ? (e) => onCursor(e.nativeEvent.selection.end) : undefined}
              placeholder={placeholder}
              placeholderTextColor={colors.textMuted}
              multiline
              {...COMPOSER_ROWS}
              style={[styles.composerInput, COMPOSER_WEB, { color: colors.text }]}
            />
            {onCamera ? (
              <Pop show={!value.trim()} style={styles.composerIcons} away={styles.composerIconsAway}>
                <Pressable
                  hitSlop={8}
                  onPress={onCamera}
                  style={styles.composerIconBtn}
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.camera')}
                >
                  <AppIcon slot="camera" size={22} color={colors.text} />
                </Pressable>
              </Pop>
            ) : null}
            {children}
          </View>
        </View>
        <Pressable
          onPress={onSend}
          disabled={!ready}
          style={({ pressed }) => [
            styles.sendBtn,
            { width: sends.width, backgroundColor: (ready && sends.ground) || withAlpha(ground, 0.9) },
            pressed && styles.sendBtnPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('chat.send')}
          accessibilityState={{ disabled: !ready }}
        >
          <AppIcon slot="send" size={sends.ground ? 20 : 24} color={ready ? sends.ink : colors.textMuted} />
        </Pressable>
      </View>
    </>
  );
}
