import React from 'react';
import { RecListingCard } from './RecListingCard';
import { clock24, leagueBadge, leagueFee, leagueTag, leagueWhere, registrationBadge, seasonDates } from '../../lib/recListings';
import { clockLabel, dayLabel, sportName } from '../../lib/sublinkOpenings';
import type { LeagueSignup, RecPickup } from '../../types/sublink';

const WEEKDAY_SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

interface Common {
  /** "12 mi", or null. */
  distance: string | null;
  /** On the map: tapping the card shows its spot. */
  onPress?: () => void;
  /** Tapping the photo (Discover: shows it on Explore Map). */
  onPhotoPress?: () => void;
  selected?: boolean;
}

/** A league signup's card (Discover's list and the map's). */
export const LeagueCard: React.FC<Common & { league: LeagueSignup }> = ({ league: l, distance, onPress, onPhotoPress, selected }) => (
  <RecListingCard
    sport={l.sport}
    badge={leagueBadge(l)}
    tone="league"
    tag={leagueTag(l)}
    title={l.league_name}
    where={[leagueWhere(l), seasonDates(l)].filter(Boolean).join(' · ')}
    timeTop={WEEKDAY_SHORT[l.day_of_week] ?? ''}
    timeBottom={clock24(l.start_time)}
    price={leagueFee(l).replace(/ (per team|free agent)$/, '')}
    distance={distance}
    url={l.source_url}
    actionLabel="Sign up"
    registration={registrationBadge(l, Date.now())}
    facility={l.facility}
    onPress={onPress}
    onPhotoPress={onPhotoPress}
    selected={selected}
  />
);

/** An open play session's card. */
export const PickupCard: React.FC<Common & { pickup: RecPickup; now: number }> = ({ pickup: p, now, distance, onPress, onPhotoPress, selected }) => (
  <RecListingCard
    sport={p.sport}
    badge="OPEN PLAY"
    tone="pickup"
    tag={`#${sportName(p.sport).replace(/\s+/g, '')}`}
    title={p.title}
    where={p.facility.name}
    timeTop={dayLabel(p.starts_at, now)}
    timeBottom={clockLabel(p.starts_at)}
    price=""
    distance={distance}
    url={p.source_url}
    actionLabel="Details"
    registration={registrationBadge(p, now)}
    facility={p.facility}
    onPress={onPress}
    onPhotoPress={onPhotoPress}
    selected={selected}
  />
);
