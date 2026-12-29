import { useEffect, useMemo, useState } from 'react';
import { Share } from 'react-native';
import { distanceMeters, listOpenings, openingShareText, openingShareUrl, urgentOpenings } from '../../lib/sublinkOpenings';
import { formatDistanceIn, useUnits } from '../../lib/units';
import { useOpeningsStore } from '../../stores/useOpeningsStore';
import { useSubRequestsStore } from '../../stores/useSubRequestsStore';
import { usePushTargetStore } from '../../stores/usePushTargetStore';
import { fetchOpening } from '../../services/sublinkApi';
import { useAuthStore } from '../../stores/useAuthStore';
import type { ClaimErrorCode, SportOpening } from '../../types/sublink';

/**
 * What Discover and the map both show: the openings near `center` that pass Discover's filters
 * (urgent ones first, then the rest), a clock that ticks every 30 seconds, and the card actions
 * (save, share, and the join screen: Claim / Join opens it, its button takes the spot). Loads for the area when it moves; saved openings load once.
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

  // The join screen (OpeningJoinSheet): which opening it shows, kept live as claims change.
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const joining = joiningId ? openings.find((o) => o.id === joiningId) ?? null : null;
  const openJoin = (o: SportOpening) => setJoiningId(o.id);
  const closeJoin = () => setJoiningId(null);
  // A tapped notification (an offer, first dibs): load that opening fresh and open its join sheet.
  const pushTarget = usePushTargetStore((s) => s.target);
  useEffect(() => {
    if (pushTarget?.kind !== 'opening') return;
    const id = pushTarget.id;
    usePushTargetStore.getState().clear();
    void (async () => {
      const token = await useAuthStore.getState().accessToken().catch(() => null);
      const fresh = await fetchOpening(id, token).catch(() => null);
      if (fresh) {
        useOpeningsStore.getState().addOpening(fresh);
        setJoiningId(id);
      }
    })();
  }, [pushTarget]);
  /** Take the spot, having accepted this waiver version. Resolves to null, or why not. */
  const join = async (o: SportOpening, acceptWaivers: string[]): Promise<ClaimErrorCode | null> => {
    const why = await claim(o.id, acceptWaivers);
    // Taken: it leaves "Sub requests for you" on the Teams page.
    if (!why) void useSubRequestsStore.getState().load();
    return why;
  };

  const onShare = (o: SportOpening) => {
    void Share.share({ message: openingShareText(o, now), url: openingShareUrl(o.id), title: o.title });
  };

  const distanceOf = (o: SportOpening) => formatDistanceIn(distanceMeters(center, o.facility), units);

  return { ...store, now, urgent, list, all, onShare, distanceOf, joining, openJoin, closeJoin, join };
}
