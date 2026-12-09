import { useEffect, useMemo, useState } from 'react';
import { Alert, Share } from 'react-native';
import { distanceMeters, listOpenings, openingShareText, openingShareUrl, urgentOpenings } from '../../lib/sublinkOpenings';
import { formatDistanceIn, useUnits } from '../../lib/units';
import { claimErrorMessage } from '../../services/sublinkApi';
import { useOpeningsStore } from '../../stores/useOpeningsStore';
import type { SportOpening } from '../../types/sublink';

/**
 * What Discover and the map both show: the openings near `center` that pass Discover's filters
 * (urgent ones first, then the rest), a clock that ticks every 30 seconds, and the card actions
 * (claim, save, share). Loads for the area when it moves; saved openings load once.
 */
export function useOpeningsView(center: { latitude: number; longitude: number }) {
  const units = useUnits();
  const store = useOpeningsStore();
  const { openings, filters, load, loadSaved, claim } = store;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    void load(center);
  }, [center.latitude, center.longitude, load]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const urgent = useMemo(() => urgentOpenings(openings, filters, center, now), [openings, filters, center, now]);
  const list = useMemo(() => listOpenings(openings, filters, center, now), [openings, filters, center, now]);
  const all = useMemo(() => [...urgent, ...list], [urgent, list]);

  const onClaim = async (o: SportOpening) => {
    const error = await claim(o.id);
    if (error) Alert.alert('Spot not claimed', claimErrorMessage(error));
  };

  const onShare = (o: SportOpening) => {
    void Share.share({ message: openingShareText(o, now), url: openingShareUrl(o.id), title: o.title });
  };

  const distanceOf = (o: SportOpening) => formatDistanceIn(distanceMeters(center, o.facility), units);

  return { ...store, now, urgent, list, all, onClaim, onShare, distanceOf };
}
