import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Marker } from '@maplibre/maplibre-react-native';
import { SportBall } from './SportBall';
import { BRAND_COLORS } from '../../lib/brand';
import type { CardBadgeTone, facilityGroups } from '../../lib/sublinkOpenings';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

type Group = ReturnType<typeof facilityGroups>[number];

/** Pin ring color: subs orange, pickup lime, league navy (the same as the cards' corner labels). */
const RING: Record<CardBadgeTone, string> = {
  urgent: BRAND_COLORS.urgent,
  pickup: BRAND_COLORS.lime,
  league: BRAND_COLORS.navy,
};

/**
 * SubLink's map pins: one round pin per facility showing its first opening's sport, ringed in the
 * color of its most pressing opening, with a count when there are several. Drawn inside the map
 * (DiscoveryMapCanvas children). The picked one is bigger and drawn on top.
 */
export const OpeningMapPins: React.FC<{
  groups: Group[];
  selectedFacilityId: string | null;
  onPress: (facilityId: string) => void;
}> = ({ groups, selectedFacilityId, onPress }) => {
  const styles = useThemedStyles(makeStyles);
  // The picked pin last, so it sits above its neighbours.
  const ordered = [...groups].sort((a, b) => Number(a.facility.id === selectedFacilityId) - Number(b.facility.id === selectedFacilityId));
  return (
    <>
      {ordered.map((g) => {
        const on = g.facility.id === selectedFacilityId;
        const n = g.openings.length;
        const size = on ? 50 : 42;
        return (
          <Marker
            key={`opening-${g.facility.id}${on ? '-sel' : ''}`}
            id={`opening-${g.facility.id}`}
            lngLat={[g.facility.longitude, g.facility.latitude]}
            anchor="center"
            onPress={() => onPress(g.facility.id)}
          >
            <View
              pointerEvents="none"
              style={[styles.pin, { width: size, height: size, borderRadius: size / 2, borderColor: RING[g.tone] }, on && styles.pinOn]}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`${g.facility.name}: ${n === 1 ? g.openings[0].title : `${n} openings`}`}
            >
              <SportBall sport={g.openings[0].sport} size={on ? 30 : 24} cut={styles.pin.backgroundColor as string} />
              {n > 1 ? (
                <View style={styles.count}>
                  <Text style={styles.countText}>{n}</Text>
                </View>
              ) : null}
            </View>
          </Marker>
        );
      })}
    </>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    pin: {
      backgroundColor: c.surface,
      borderWidth: 3,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000000',
      shadowOpacity: 0.25,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
      elevation: 4,
    },
    pinOn: { borderWidth: 4 },
    count: {
      position: 'absolute',
      top: -5,
      right: -7,
      minWidth: 19,
      height: 19,
      paddingHorizontal: 4,
      borderRadius: 10,
      backgroundColor: BRAND_COLORS.navy,
      borderWidth: 1.5,
      borderColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    countText: { color: BRAND_COLORS.lime, fontSize: 10, fontWeight: '900' },
  });
