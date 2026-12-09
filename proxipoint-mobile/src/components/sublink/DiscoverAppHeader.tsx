import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Bell, Search } from 'lucide-react-native';
import { AppLogo } from '../brand/AppLogo';
import { BRAND_COLORS } from '../../lib/brand';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

interface Props {
  /** Search button: opens (or closes) the search field under the filters. */
  searchOpen: boolean;
  onToggleSearch: () => void;
  /** Unread alerts; a badge on the bell when above 0. */
  unreadAlerts: number;
  onOpenAlerts: () => void;
  avatarUri: string | null;
  /** For the avatar's initial when there's no photo. */
  displayName: string;
  onOpenProfile: () => void;
}

/** SubLink Discover's top bar: the logo and "Discover" on the left; search, the bell and your avatar on the right. */
export const DiscoverAppHeader: React.FC<Props> = ({ searchOpen, onToggleSearch, unreadAlerts, onOpenAlerts, avatarUri, displayName, onOpenProfile }) => {
  const styles = useThemedStyles(makeStyles);
  const initial = displayName.trim().charAt(0).toUpperCase() || '?';
  return (
    <View style={styles.bar}>
      <AppLogo size={32} />
      <Text style={styles.title} accessibilityRole="header">
        Discover
      </Text>
      <TouchableOpacity
        style={[styles.iconButton, searchOpen && styles.iconButtonOn]}
        onPress={onToggleSearch}
        accessibilityRole="button"
        accessibilityLabel={searchOpen ? 'Close search' : 'Search'}
        accessibilityState={{ expanded: searchOpen }}
        hitSlop={6}
      >
        <Search size={21} color={searchOpen ? BRAND_COLORS.navy : styles.icon.color} strokeWidth={2.2} />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.iconButton}
        onPress={onOpenAlerts}
        accessibilityRole="button"
        accessibilityLabel={unreadAlerts ? `Alerts, ${unreadAlerts} unread` : 'Alerts'}
        hitSlop={6}
      >
        <Bell size={22} color={styles.icon.color} />
        {unreadAlerts > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unreadAlerts > 9 ? '9+' : unreadAlerts}</Text>
          </View>
        ) : null}
      </TouchableOpacity>
      <TouchableOpacity onPress={onOpenProfile} accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={6}>
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <Text style={styles.initial}>{initial}</Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

const AVATAR = 34;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8 },
    title: { flex: 1, color: c.text, fontSize: 22, fontWeight: '900' },
    icon: { color: c.textBody },
    iconButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    iconButtonOn: { backgroundColor: BRAND_COLORS.lime },
    badge: {
      position: 'absolute',
      top: 3,
      right: 2,
      minWidth: 17,
      height: 17,
      paddingHorizontal: 4,
      borderRadius: 9,
      backgroundColor: BRAND_COLORS.urgent,
      borderWidth: 2,
      borderColor: c.base,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
    avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },
    avatarEmpty: { backgroundColor: BRAND_COLORS.navy, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.border },
    initial: { color: BRAND_COLORS.lime, fontSize: 15, fontWeight: '900' },
  });
