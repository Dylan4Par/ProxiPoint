import React from 'react';
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarPlus, ChevronRight, Flag, MessageSquare, UserPlus, Users, X, type LucideIcon } from 'lucide-react-native';
import { BRAND_COLORS, COMMUNITIES_ON } from '../../lib/brand';
import { useTheme, useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

/** What the + in the bottom bar can make (SubLink). */
export type CreateNewChoice = 'sub' | 'event' | 'post' | 'team' | 'community';

interface Option {
  key: CreateNewChoice;
  Icon: LucideIcon;
  /** Icon color; its circle is the same color, faded. */
  color: string;
  title: string;
  body: string;
}

const ALL_OPTIONS: Option[] = [
  {
    key: 'sub',
    Icon: UserPlus,
    color: BRAND_COLORS.urgent,
    title: 'Sub Request',
    body: 'Need an extra player for a game tonight or an upcoming league match.',
  },
  {
    key: 'event',
    Icon: CalendarPlus,
    color: '#3F8F12',
    title: 'Add Event',
    body: 'Schedule a pickup game, practice, tournament, or social gathering.',
  },
  {
    key: 'post',
    Icon: MessageSquare,
    color: BRAND_COLORS.blue,
    title: 'Community Post',
    body: 'Share news, photos, game updates, or chat with local communities.',
  },
  {
    key: 'team',
    Icon: Users,
    color: '#6D4BD8',
    title: 'Register Team / Free Agent',
    body: 'Start a team and share its roster link, or find a team on Discover.',
  },
  {
    key: 'community',
    Icon: Flag,
    color: '#B7791F',
    title: 'Create Community',
    body: 'Start a new hub for your league, sport club, running group, or facility.',
  },
];

// Communities are hidden for now (Teams took their tab).
const OPTIONS = ALL_OPTIONS.filter((o) => COMMUNITIES_ON || (o.key !== 'post' && o.key !== 'community'));

/**
 * SubLink's + in the bottom bar: "Create New..." with one row per thing you can make. Rows are
 * white cards with a colored icon in a faded circle and a chevron, on a sheet that slides up.
 */
export const CreateNewSheet: React.FC<{
  visible: boolean;
  onPick: (choice: CreateNewChoice) => void;
  onClose: () => void;
}> = ({ visible, onPick, onClose }) => {
  const styles = useThemedStyles(createStyles);
  const { colors: c } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]} testID="create-new">
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>Create New...</Text>
          <TouchableOpacity
            style={styles.close}
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close"
            testID="create-new-close"
          >
            <X size={18} color={c.textMuted} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>
        {OPTIONS.map(({ key, Icon, color, title, body }) => (
          <TouchableOpacity
            key={key}
            style={styles.option}
            onPress={() => onPick(key)}
            accessibilityRole="button"
            accessibilityLabel={`${title}. ${body}`}
            testID={`create-new-${key}`}
          >
            <View style={[styles.icon, { backgroundColor: `${color}1F` }]}>
              <Icon size={22} color={color} strokeWidth={2.1} />
            </View>
            <View style={styles.copy}>
              <Text style={styles.optionTitle}>{title}</Text>
              <Text style={styles.optionBody}>{body}</Text>
            </View>
            <ChevronRight size={20} color={c.textMuted} strokeWidth={2.25} />
          </TouchableOpacity>
        ))}
      </View>
    </Modal>
  );
};

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(1, 21, 48, 0.45)' },
    sheet: {
      backgroundColor: c.sheet,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingTop: 8,
      paddingHorizontal: 16,
      gap: 10,
      borderTopWidth: 1,
      borderColor: c.border,
    },
    handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.borderStrong },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, marginBottom: 2 },
    title: { color: c.text, fontSize: 20, fontWeight: '800' },
    close: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 14,
      paddingHorizontal: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    copy: { flex: 1, gap: 3 },
    optionTitle: { color: c.text, fontSize: 16, fontWeight: '800' },
    optionBody: { color: c.textMuted, fontSize: 13, lineHeight: 18 },
  });
