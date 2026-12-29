import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { Marker } from '@maplibre/maplibre-react-native';
import { Users } from 'lucide-react-native';
import { SportBall } from './SportBall';
import { BRAND_COLORS } from '../../lib/brand';
import type { CardBadgeTone, MapPinItem, PinCluster } from '../../lib/sublinkOpenings';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

/** Pin ring color: subs orange, pickup lime, league navy (the same as the cards' corner labels). */
const RING: Record<CardBadgeTone, string> = {
  urgent: BRAND_COLORS.urgent,
  pickup: BRAND_COLORS.lime,
  league: BRAND_COLORS.navy,
};

/** How long each sport shows on a pin that has several. */
const CYCLE_MS = 1000;

/**
 * SubLink's map pins: one round pin per group of nearby facilities (see clusterPins). A pin with
 * several sports shows each in turn, one a second; the count is how many openings it holds. The
 * ring is the color of the most pressing opening there. The picked one is bigger and on top.
 * With Reduce Motion on, pins hold on their first sport.
 */
export const OpeningMapPins: React.FC<{
  clusters: Array<PinCluster<MapPinItem>>;
  /** Facilities picked (from a pin or a card); the pin holding them is drawn picked. */
  pickedFacilityIds: string[];
  onPress: (cluster: PinCluster<MapPinItem>) => void;
}> = ({ clusters, pickedFacilityIds, onPress }) => {
  const styles = useThemedStyles(makeStyles);
  const [tick, setTick] = useState(0);
  const [still, setStill] = useState(false);
  const anyCycling = clusters.some((c) => c.sports.length > 1);

  useEffect(() => {
    let on = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => on && setStill(v))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => {
      on = false;
      sub.remove();
    };
  }, []);

  // One clock for every pin, so they change together (and only while some pin has more to show).
  useEffect(() => {
    if (still || !anyCycling) return;
    const timer = setInterval(() => setTick((t) => t + 1), CYCLE_MS);
    return () => clearInterval(timer);
  }, [still, anyCycling]);

  const isPicked = (c: PinCluster<MapPinItem>) => pickedFacilityIds.length > 0 && pickedFacilityIds.every((id) => c.facilityIds.includes(id));
  // The picked pin last, so it sits above its neighbours.
  const ordered = [...clusters].sort((a, b) => Number(isPicked(a)) - Number(isPicked(b)));

  return (
    <>
      {ordered.map((c) => {
        const on = isPicked(c);
        const n = c.openings.length;
        const size = on ? 50 : 42;
        const sport = c.sports[still ? 0 : tick % c.sports.length];
        const places = c.facilityIds.length;
        // Teams here looking for players: a lime ring outside and a people badge.
        const teams = c.openings.reduce((sum, o) => sum + (o.teamsNeeded ?? 0), 0);
        return (
          <Marker
            key={`opening-${c.key}${on ? '-sel' : ''}`}
            id={`opening-${c.key}`}
            lngLat={[c.longitude, c.latitude]}
            anchor="center"
            onPress={() => onPress(c)}
          >
            <View
              pointerEvents="none"
              style={[
                styles.pin,
                { width: size, height: size, borderRadius: size / 2, borderColor: RING[c.tone] },
                on && styles.pinOn,
                teams > 0 && styles.pinTeams,
              ]}
              accessible
              accessibilityRole="button"
              accessibilityHint={teams ? `${teams === 1 ? '1 team needs' : `${teams} teams need`} players here` : undefined}
              accessibilityLabel={
                n === 1
                  ? `${c.openings[0].facility.name}: ${c.openings[0].title}`
                  : places > 1
                    ? `${n} openings at ${places} places nearby. Show them`
                    : `${c.openings[0].facility.name}: ${n} openings`
              }
            >
              <SportBall sport={sport} size={on ? 30 : 24} cut={styles.pin.backgroundColor as string} />
              {teams > 0 ? (
                <View style={styles.teams}>
                  <Users size={11} color={BRAND_COLORS.navy} strokeWidth={3} />
                </View>
              ) : null}
              {n > 1 ? (
                <View style={styles.count}>
                  <Text style={styles.countText}>{n > 99 ? '99+' : n}</Text>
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
    // A lime halo around the ring (Android draws the shadow as elevation only, so the badge carries it too).
    pinTeams: { shadowColor: BRAND_COLORS.lime, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
    teams: {
      position: 'absolute',
      bottom: -5,
      left: -7,
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: BRAND_COLORS.lime,
      borderWidth: 1.5,
      borderColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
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
