import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Bell, MapPin, Search, Settings } from 'lucide-react-native';
import { BRAND_COLORS } from '../../lib/brand';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

interface Props {
  /** Search button: opens (or closes) the search field under the filters. */
  searchOpen: boolean;
  onToggleSearch: () => void;
  /** Unread alerts; a badge on the bell when above 0. */
  unreadAlerts: number;
  onOpenAlerts: () => void;
  onOpenSettings: () => void;
  /** The area Discover shows ("Erie, CO"), as a pill after the title; tap to change it. */
  areaName?: string;
  onPickLocation?: () => void;
}

/**
 * SubLink Discover's top bar: "Discover" and the area pill on the left; search, the alerts bell and
 * Settings on the right.
 */
export const DiscoverAppHeader: React.FC<Props> = ({
  searchOpen,
  onToggleSearch,
  unreadAlerts,
  onOpenAlerts,
  onOpenSettings,
  areaName,
  onPickLocation,
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.bar}>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          Discover
        </Text>
        {areaName ? (
          <TouchableOpacity
            style={styles.area}
            onPress={onPickLocation}
            disabled={!onPickLocation}
            accessibilityRole="button"
            accessibilityLabel={`Area: ${areaName}. Change area`}
            hitSlop={6}
            testID="discover-area"
          >
            <MapPin size={14} color={styles.areaText.color} strokeWidth={2.4} />
            <Text style={styles.areaText} numberOfLines={1}>
              {areaName}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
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
      <TouchableOpacity
        style={styles.iconButton}
        onPress={onOpenSettings}
        accessibilityRole="button"
        accessibilityLabel="Settings"
        hitSlop={6}
      >
        <Settings size={22} color={styles.icon.color} />
      </TouchableOpacity>
    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 16, paddingRight: 10, paddingTop: 6, paddingBottom: 8 },
    titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
    title: { color: c.text, fontSize: 22, fontWeight: '900' },
    area: {
      flexShrink: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      height: 30,
      borderRadius: 15,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    areaText: { flexShrink: 1, color: c.textBody, fontSize: 13, fontWeight: '700' },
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
  });
