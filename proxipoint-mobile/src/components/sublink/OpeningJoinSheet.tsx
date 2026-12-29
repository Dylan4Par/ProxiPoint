import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, Map as MapLibreMap, Marker, type StyleSpecification } from '@maplibre/maplibre-react-native';
import {
  Bookmark,
  CalendarDays,
  Check,
  CircleCheck,
  ExternalLink,
  Globe,
  LifeBuoy,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
  Shirt,
  ShieldCheck,
  Ticket,
  Trophy,
  Users,
  X,
} from 'lucide-react-native';
import { SportBall } from './SportBall';
import { BRAND_COLORS, SUPPORT_EMAIL } from '../../lib/brand';
import { MAP_ATTRIBUTION, MAP_STYLES } from '../../lib/mapTileUrls';
import { resolveMapMode, useMapStyle } from '../../lib/mapStyle';
import {
  cardBadge,
  contactOptions,
  detailWhen,
  directionsUrl,
  facilityLine,
  feeChip,
  leagueNight,
  levelLine,
  spotsLeft,
  spotsLine,
  sportTag,
  submitLabel,
  type CardBadgeTone,
} from '../../lib/sublinkOpenings';
import { SUBLINK_WAIVER, waiversToAccept } from '../../lib/sublinkWaiver';
import { useWaiverStore } from '../../stores/useWaiverStore';
import { useOpeningsStore } from '../../stores/useOpeningsStore';
import { useSubRequestsStore } from '../../stores/useSubRequestsStore';
import { clockAt, joinState, liveOffer, offerClock, waitlistLine } from '../../lib/waitlist';
import { boostOpening, fetchOpening } from '../../services/sublinkApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useDetailsStore } from '../../stores/useDetailsStore';
import { DetailsFields } from './DetailsFields';
import { genderFits, guardianBlocks, isMinor, looksLikeEmail, missingForSpot, oldEnough, type Gender } from '../../lib/accountDetails';
import { claimErrorMessage } from '../../services/sublinkApi';
import { useTheme, useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import type { ClaimErrorCode, SportOpening } from '../../types/sublink';

/** How long "Passed" shows before the sheet closes itself. */
const PASS_CLOSE_MS = 1500;

interface Props {
  opening: SportOpening;
  now: number;
  claiming: boolean;
  saved: boolean;
  onToggleSave: () => void;
  onShare: () => void;
  /** Take the spot, having accepted these waiver versions; resolves to null or why not. */
  onJoin: (acceptWaivers: string[]) => Promise<ClaimErrorCode | null>;
  onClose: () => void;
}

const RING: Record<CardBadgeTone, string> = { urgent: BRAND_COLORS.urgent, pickup: BRAND_COLORS.lime, league: BRAND_COLORS.navy };
const BADGE_TEXT: Record<CardBadgeTone, string> = { urgent: '#FFFFFF', league: BRAND_COLORS.lime, pickup: BRAND_COLORS.navy };
const CONTACT_ICON = { phone: Phone, email: Mail, web: Globe, support: LifeBuoy } as const;
/** The locked map's zoom: a few streets around the spot. */
const MAP_ZOOM = 14.5;
const MAP_H = 210;

/**
 * The join screen, opened by a card's Claim / Join button (Discover, the urgent row and the map):
 *   - a map locked on the spot (it can't be moved), with Directions
 *   - the opening: when, where, spots, level, price, league, team, notes
 *   - Save, Share and Contact (the organizer's public contact, else SubLink support)
 *   - the waivers still to accept, each with "I've read and agree": SubLink's waiver once per
 *     account (again only when its version changes), and the league's own waiver if the opening
 *     has one. Nothing to accept: a line saying SubLink's waiver is already accepted.
 *   - the button to take the spot, which works only once every waiver shown is accepted; the
 *     claim sends the versions accepted. Once in, it says so and offers Done.
 */
export const OpeningJoinSheet: React.FC<Props> = ({ opening: o, now, claiming, saved, onToggleSave, onShare, onJoin, onClose }) => {
  const styles = useThemedStyles(makeStyles);
  const { mode: appMode } = useTheme();
  const mapMode = resolveMapMode(useMapStyle(), appMode);
  const insets = useSafeAreaInsets();
  const accepted = useWaiverStore((st) => st.accepted);
  const refreshWaivers = useWaiverStore((st) => st.refresh);
  const [agreedTo, setAgreedTo] = useState<string[]>([]);
  const [error, setError] = useState<ClaimErrorCode | null>(null);
  const [showContact, setShowContact] = useState(false);
  // Birth date (16+), for a Women's/Men's spot gender, and for 16-17 a parent or guardian: asked
  // here when missing (details.go, guardian.go).
  const details = useDetailsStore((st) => st.details);
  const refreshDetails = useDetailsStore((st) => st.refresh);
  const saveDetails = useDetailsStore((st) => st.save);
  const sendGuardian = useDetailsStore((st) => st.sendGuardian);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [gender, setGender] = useState<Gender | null>(null);
  const [guardianEmail, setGuardianEmail] = useState('');
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    void refreshDetails();
  }, [refreshDetails]);
  const missing = missingForSpot(details, o.gender_needed);
  // A birth date picked here that's 16 or 17 asks for the guardian too.
  const ask = birthDate && isMinor(birthDate, new Date()) && !missing.includes('guardian') ? [...missing, 'guardian' as const] : missing;
  const pickedGender = gender ?? details?.gender ?? null;
  const detailsReady =
    (!ask.includes('birthDate') || (!!birthDate && oldEnough(birthDate, new Date()))) &&
    (!ask.includes('gender') || !!gender) &&
    (!ask.includes('guardian') || looksLikeEmail(guardianEmail)) &&
    genderFits(pickedGender, o.gender_needed);
  // 16-17 waiting on their guardian (no new email needed): can't take spots yet.
  const waitingOnGuardian = guardianBlocks(details) && !ask.includes('guardian');
  const adultsOnlyForMe = !!o.adults_only && !!details?.minor;

  const badge = cardBadge(o);
  const waivers = waiversToAccept(o, accepted);
  const agreed = waivers.every((w) => agreedTo.includes(w.version));
  const toggle = (version: string) =>
    setAgreedTo((list) => (list.includes(version) ? list.filter((v) => v !== version) : [...list, version]));
  useEffect(() => {
    void refreshWaivers();
  }, [refreshWaivers]);
  const contacts = contactOptions(o, SUPPORT_EMAIL);
  const night = leagueNight(o);
  const inAlready = !!o.claimed_by_me;
  // Waitlist and offers (waitlist.go): a ticking clock while a spot is held for me.
  const [tickNow, setTickNow] = useState(now);
  const offer = liveOffer(o.waitlist, Math.max(now, tickNow));
  useEffect(() => {
    if (!offer) return;
    const t = setInterval(() => setTickNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [offer]);
  const state = joinState(o, Math.max(now, tickNow));
  const runWaitlist = useOpeningsStore((st) => st.waitlist);
  // A guest looking around: they see the spot, and taking it asks them to sign up first.
  const guest = useAuthStore((st) => st.status !== 'signedIn');
  const askToSignIn = useAuthStore((st) => st.askToSignIn);
  const [waitBusy, setWaitBusy] = useState(false);
  const waitlistAction = async (action: 'join' | 'leave' | 'pass') => {
    setWaitBusy(true);
    setError(null);
    const why = await runWaitlist(o.id, action);
    setWaitBusy(false);
    if (why) setError(why);
    else if (action === 'join') setNotice("You're on the waitlist. If a spot opens, you'll get a notification and 15 minutes to take it.");
    else if (action === 'pass') {
      // Done with it: off "Sub requests for you", and the sheet closes after a moment.
      setNotice('Passed. The next player gets the spot.');
      useSubRequestsStore.getState().drop(o.id);
      void useSubRequestsStore.getState().load();
      closeTimer.current = setTimeout(onClose, PASS_CLOSE_MS);
    } else setNotice('You left the waitlist.');
  };
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);
  const full = !inAlready && !offer && (spotsLeft(o) === 0 || o.status === 'filled');
  const regularsFirst = state === 'regulars_first';
  const started = !inAlready && Date.parse(o.starts_at) <= now;
  const canSubmit = agreed && detailsReady && !claiming && !full && !started && !waitingOnGuardian && !adultsOnlyForMe && !regularsFirst;
  const place = [o.facility.address, o.facility.city].filter(Boolean).join(', ');
  const center: [number, number] = [o.facility.longitude, o.facility.latitude];

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    setDetailsError(null);
    setNotice(null);
    const saveBody = {
      ...(ask.includes('birthDate') && birthDate ? { birthDate } : {}),
      ...(ask.includes('gender') && gender ? { gender } : {}),
    };
    if (Object.keys(saveBody).length) {
      try {
        await saveDetails(saveBody);
      } catch (e) {
        setDetailsError(e instanceof Error ? e.message : "Couldn't save that. Try again.");
        return;
      }
    }
    if (ask.includes('guardian')) {
      // 16-17: email the guardian; the spot can be taken once they approve.
      try {
        await sendGuardian(guardianEmail);
        setNotice(`We emailed ${guardianEmail.trim()}. You can take spots once they approve your account.`);
      } catch (e) {
        setDetailsError(e instanceof Error ? e.message : "Couldn't send that. Try again.");
      }
      return;
    }
    const why = await onJoin(waivers.map((w) => w.version));
    if (why === 'details_required' || why === 'gender_mismatch' || why?.startsWith('guardian')) void refreshDetails();
    if (why) {
      setError(why);
      // A changed or missing waiver has to be read and accepted again.
      if (why === 'waiver_changed' || why === 'waiver_required') {
        setAgreedTo([]);
        void refreshWaivers();
      }
    }
  };

  const open = (url: string) => void Linking.openURL(url).catch(() => undefined);
  const directions = directionsUrl(o.facility);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {/* Map, locked on the spot: no panning or zooming. */}
          <View style={[styles.map, { height: MAP_H + insets.top }]}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <MapLibreMap
                style={StyleSheet.absoluteFill}
                mapStyle={MAP_STYLES[mapMode] as string | StyleSpecification}
                touchRotate={false}
                touchPitch={false}
                attribution={false}
                logo={false}
                compass={false}
                scaleBar={false}
              >
                <Camera initialViewState={{ center, zoom: MAP_ZOOM }} />
                <Marker id="join-spot" lngLat={center} anchor="center">
                  <View style={[styles.pin, { borderColor: RING[badge.tone] }]}>
                    <SportBall sport={o.sport} size={30} cut={styles.pin.backgroundColor as string} />
                  </View>
                </Marker>
              </MapLibreMap>
            </View>
            <TouchableOpacity
              style={[styles.close, { top: insets.top + 10 }]}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              hitSlop={8}
            >
              <X size={20} color={styles.ink.color} strokeWidth={2.6} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.directions} onPress={() => open(directions)} accessibilityRole="link" accessibilityLabel={`Directions to ${o.facility.name}`}>
              <Navigation size={14} color={BRAND_COLORS.navy} strokeWidth={2.6} />
              <Text style={styles.directionsText}>Directions</Text>
            </TouchableOpacity>
            <Text style={styles.credit} pointerEvents="none">
              {MAP_ATTRIBUTION}
            </Text>
          </View>

          <View style={styles.body}>
            <View style={styles.badgeRow}>
              <View style={[styles.badge, { backgroundColor: RING[badge.tone] }]}>
                <Text style={[styles.badgeText, { color: BADGE_TEXT[badge.tone] }]}>{badge.label}</Text>
              </View>
              <Text style={styles.tag} numberOfLines={1}>
                {sportTag(o)}
              </Text>
            </View>
            <Text style={styles.title} accessibilityRole="header">
              {o.title}
            </Text>
            <Text style={styles.facility}>{facilityLine(o)}</Text>

            {/* Save · Share · Contact */}
            <View style={styles.actions}>
              <TouchableOpacity style={[styles.action, saved && styles.actionOn]} onPress={onToggleSave} accessibilityRole="button" accessibilityState={{ selected: saved }}>
                <Bookmark size={17} color={saved ? styles.accent.color : styles.body2.color} fill={saved ? styles.accent.color : 'transparent'} strokeWidth={2.2} />
                <Text style={styles.actionText}>{saved ? 'Saved' : 'Save'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.action} onPress={onShare} accessibilityRole="button">
                <Share2 size={17} color={styles.body2.color} strokeWidth={2.2} />
                <Text style={styles.actionText}>Share</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.action, showContact && styles.actionOn]}
                onPress={() => (contacts.length === 1 && contacts[0].kind !== 'support' ? open(contacts[0].url) : setShowContact(!showContact))}
                accessibilityRole="button"
                accessibilityState={{ expanded: showContact }}
              >
                <MessageCircle size={17} color={styles.body2.color} strokeWidth={2.2} />
                <Text style={styles.actionText}>Contact</Text>
              </TouchableOpacity>
            </View>
            {showContact ? (
              <View style={styles.contactBox}>
                {contacts[0].kind === 'support' ? (
                  <Text style={styles.contactNote}>This organizer hasn't added a contact. SubLink support can pass your question along.</Text>
                ) : null}
                {contacts.map((c) => {
                  const Icon = CONTACT_ICON[c.kind];
                  return (
                    <TouchableOpacity key={c.kind} style={styles.contactRow} onPress={() => open(c.url)} accessibilityRole="link">
                      <Icon size={17} color={styles.accent.color} strokeWidth={2.3} />
                      <Text style={styles.contactText}>{c.label}</Text>
                      <ExternalLink size={14} color={styles.muted.color} />
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            {/* The details */}
            <View style={styles.info}>
              <Row icon={CalendarDays} text={detailWhen(o)} sub={night} />
              <Row icon={MapPin} text={facilityLine(o)} sub={place || null} badge={o.facility.is_verified ? 'Verified' : null} />
              <Row icon={Users} text={spotsLine(o)} />
              <Row icon={Trophy} text={levelLine(o)} sub={o.league ? o.league.league_name : null} />
              <Row icon={Ticket} text={feeChip(o) === 'FREE' ? 'Free' : feeChip(o)} />
              {o.team_name || o.captain_handle ? (
                <Row icon={Shirt} text={o.team_name ?? 'Team'} sub={o.captain_handle ? `Posted by @${o.captain_handle.replace(/^@/, '')}` : null} last />
              ) : null}
            </View>
            {o.notes ? (
              <>
                <Text style={styles.section}>FROM THE ORGANIZER</Text>
                <Text style={styles.notes}>{o.notes}</Text>
              </>
            ) : null}

            {/* Waivers: SubLink's once per account, and the league's own if there is one. */}
            {inAlready || guest ? null : waivers.length === 0 ? (
              <View style={styles.waiverDoneRow}>
                <ShieldCheck size={18} color={styles.accent.color} strokeWidth={2.2} />
                <Text style={styles.waiverDoneText}>{`You've accepted the ${SUBLINK_WAIVER.title}.`}</Text>
              </View>
            ) : (
              <>
                <Text style={styles.section}>{waivers.length > 1 ? 'WAIVERS' : 'WAIVER'}</Text>
                {waivers.map((w) => {
                  const on = agreedTo.includes(w.version);
                  return (
                    <View key={w.version} style={styles.waiverBlock}>
                      <View style={styles.waiver}>
                        <Text style={styles.waiverTitle}>{w.title}</Text>
                        {w.version === SUBLINK_WAIVER.version ? (
                          <Text style={styles.waiverOnce}>You accept this once. It covers every game you join.</Text>
                        ) : null}
                        {w.text ? (
                          <ScrollView style={styles.waiverScroll} nestedScrollEnabled>
                            <Text style={styles.waiverText}>{w.text}</Text>
                          </ScrollView>
                        ) : null}
                        {w.url ? (
                          <TouchableOpacity style={styles.waiverLink} onPress={() => open(w.url!)} accessibilityRole="link">
                            <Text style={styles.waiverLinkText}>Read the full waiver</Text>
                            <ExternalLink size={14} color={styles.accent.color} />
                          </TouchableOpacity>
                        ) : null}
                      </View>
                      <Pressable
                        style={styles.agreeRow}
                        onPress={() => toggle(w.version)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={`I've read ${w.title} and agree to it`}
                        hitSlop={6}
                      >
                        <View style={[styles.box, on && styles.boxOn]}>{on ? <Check size={16} color={BRAND_COLORS.navy} strokeWidth={3.2} /> : null}</View>
                        <Text style={styles.agreeText}>I've read this waiver and agree to it.</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </>
            )}
          </View>
          {!inAlready && !guest && (ask.length || !genderFits(pickedGender, o.gender_needed)) ? (
            <View style={styles.detailsBox}>
              <Text style={styles.section}>YOUR DETAILS</Text>
              {ask.length ? (
                <DetailsFields
                  ask={ask}
                  birthDate={birthDate}
                  gender={gender}
                  onBirthDate={setBirthDate}
                  onGender={setGender}
                  genderRequired={o.gender_needed !== 'any'}
                  guardianEmail={guardianEmail}
                  onGuardianEmail={setGuardianEmail}
                />
              ) : null}
              {birthDate && !oldEnough(birthDate, new Date()) ? <Text style={styles.error}>SubLink is for players 16 and over.</Text> : null}
              {!genderFits(pickedGender, o.gender_needed) && pickedGender ? (
                <Text style={styles.error}>{`This spot is for ${o.gender_needed === 'female' ? 'women' : 'men'}.`}</Text>
              ) : null}
            </View>
          ) : null}
          {!inAlready && (waitingOnGuardian || adultsOnlyForMe) ? (
            <View style={styles.detailsBox}>
              <Text style={styles.section}>{adultsOnlyForMe ? 'ADULTS ONLY' : 'WAITING ON YOUR PARENT OR GUARDIAN'}</Text>
              <Text style={styles.minorNote}>
                {adultsOnlyForMe
                  ? 'This spot is for players 18 and over.'
                  : `We emailed ${details?.guardian?.email ?? 'your parent or guardian'}. Once they approve your account, you can take spots. You can send the email again from Profile.`}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Fixed at the bottom: the button that takes the spot */}
        <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
          {notice ? (
            <Text style={styles.notice} accessibilityLiveRegion="polite">
              {notice}
            </Text>
          ) : null}
          {error || detailsError ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {detailsError ?? claimErrorMessage(error!)}
            </Text>
          ) : null}
          {o.is_mine && o.status === 'open' && Date.parse(o.starts_at) > now ? (
            o.boosted_until && Date.parse(o.boosted_until) > now ? (
              <Text style={styles.notice}>{`Boosted until ${clockAt(o.boosted_until)}: it's at the top of Discover with an Urgent badge.`}</Text>
            ) : (
              <TouchableOpacity
                style={styles.boostBtn}
                disabled={waitBusy}
                accessibilityRole="button"
                testID="boost-button"
                onPress={async () => {
                  setWaitBusy(true);
                  setError(null);
                  try {
                    const token = await useAuthStore.getState().accessToken().catch(() => null);
                    setNotice(await boostOpening(o.id, token));
                    const fresh = await fetchOpening(o.id, token).catch(() => null);
                    if (fresh) useOpeningsStore.setState((st) => ({ openings: st.openings.map((x) => (x.id === o.id ? fresh : x)) }));
                  } catch (e) {
                    setNotice(e instanceof Error ? e.message : 'Try again.');
                  }
                  setWaitBusy(false);
                }}
              >
                <Text style={styles.boostText}>Urgent boost</Text>
                <Text style={styles.boostSub}>Pro: 12 hours at the top, and more players alerted</Text>
              </TouchableOpacity>
            )
          ) : null}
          {offer && !inAlready ? (
            <View style={styles.offerBox} accessibilityLiveRegion="polite">
              <Text style={styles.offerTitle}>A spot opened up, and it's yours</Text>
              <Text style={styles.offerClock}>{`Held for you for ${offerClock(offer, Math.max(now, tickNow))}`}</Text>
            </View>
          ) : null}
          {regularsFirst && o.head_start_until ? (
            <Text style={styles.notice}>{`The team's regular subs get first dibs until ${clockAt(o.head_start_until)}. Check back then.`}</Text>
          ) : null}
          {o.first_dibs && o.head_start_until && !inAlready ? (
            <Text style={styles.notice}>{`You're one of this team's regulars, so you see it first (until ${clockAt(o.head_start_until)}).`}</Text>
          ) : null}
          {guest ? (
            <TouchableOpacity
              style={[styles.submit, (started || o.status !== 'open') && !full && styles.submitOff]}
              disabled={started && !full}
              onPress={() =>
                askToSignIn(
                  full
                    ? 'Sign up to join the waitlist. If a spot opens, you’ll get 15 minutes to take it.'
                    : 'Sign up to take this spot. It’s free, and it takes about a minute.',
                )
              }
              accessibilityRole="button"
              testID="guest-join"
            >
              <Text style={styles.submitText}>{started && !full ? 'Already started' : full ? 'Sign up to join the waitlist' : 'Sign up to take this spot'}</Text>
            </TouchableOpacity>
          ) : full && !started && (state === 'waitlist_join' || state === 'waitlist_on') ? (
            <>
              <Text style={styles.notice}>
                {state === 'waitlist_on'
                  ? `${waitlistLine(o.waitlist)} If a spot opens, you'll get a notification and 15 minutes to take it.`
                  : `All spots are taken. ${waitlistLine(o.waitlist)} Join the waitlist: if a sub drops out, the first player waiting gets 15 minutes to take the spot.`}
              </Text>
              <TouchableOpacity
                style={[styles.submit, state === 'waitlist_on' && styles.submitGhost]}
                onPress={() => void waitlistAction(state === 'waitlist_on' ? 'leave' : 'join')}
                disabled={waitBusy || adultsOnlyForMe || waitingOnGuardian}
                accessibilityRole="button"
                accessibilityState={{ busy: waitBusy }}
                testID="waitlist-button"
              >
                {waitBusy ? (
                  <ActivityIndicator color={BRAND_COLORS.navy} />
                ) : (
                  <Text style={[styles.submitText, state === 'waitlist_on' && styles.ghostText]}>{state === 'waitlist_on' ? 'Leave the waitlist' : 'Join the waitlist'}</Text>
                )}
              </TouchableOpacity>
            </>
          ) : inAlready ? (
            <>
              <View style={styles.inRow} accessibilityLiveRegion="polite">
                <CircleCheck size={20} color={styles.accent.color} strokeWidth={2.4} />
                <Text style={styles.inText}>{`You're in. See you ${detailWhen(o).replace(' · ', ' at ')}.`}</Text>
              </View>
              <TouchableOpacity style={styles.submit} onPress={onClose} accessibilityRole="button">
                <Text style={styles.submitText}>Done</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={[styles.submit, !canSubmit && styles.submitOff]}
              onPress={() => void submit()}
              disabled={!canSubmit}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit, busy: claiming }}
              accessibilityHint={agreed ? undefined : waivers.length > 1 ? 'Accept both waivers first' : 'Accept the waiver first'}
            >
              {claiming ? (
                <ActivityIndicator color={BRAND_COLORS.navy} />
              ) : (
                <Text style={[styles.submitText, !canSubmit && styles.submitTextOff]}>
                  {full
                    ? 'Full'
                    : started
                      ? 'Already started'
                      : adultsOnlyForMe
                        ? 'Adults only (18+)'
                      : waitingOnGuardian
                        ? 'Waiting on your guardian'
                      : agreed && ask.includes('guardian') && detailsReady
                        ? 'Email my parent or guardian'
                      : agreed && !detailsReady
                        ? 'Add your details above'
                      : regularsFirst
                        ? 'Regulars first'
                        : agreed && offer
                        ? 'Take it'
                        : agreed
                        ? submitLabel(o)
                        : `Accept the ${waivers.length > 1 ? 'waivers' : 'waiver'} to ${offer ? 'take it' : submitLabel(o).toLowerCase()}`}
                </Text>
              )}
            </TouchableOpacity>
          )}
          {offer && !inAlready ? (
            <TouchableOpacity style={styles.passBtn} onPress={() => void waitlistAction('pass')} disabled={waitBusy} accessibilityRole="button">
              <Text style={styles.passText}>Pass, give it to the next player</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </Modal>
  );
};

const Row: React.FC<{
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  text: string;
  sub?: string | null;
  badge?: string | null;
  last?: boolean;
}> = ({ icon: Icon, text, sub, badge, last }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <Icon size={18} color={styles.muted.color} strokeWidth={2.2} />
      <View style={styles.rowText}>
        <Text style={styles.rowMain}>{text}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      {badge ? (
        <View style={styles.verified}>
          <ShieldCheck size={13} color={styles.muted.color} strokeWidth={2.2} />
          <Text style={styles.verifiedText}>{badge}</Text>
        </View>
      ) : null}
    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    ink: { color: c.text },
    muted: { color: c.textMuted },
    body2: { color: c.textBody },
    accent: { color: c.accent },
    screen: { flex: 1, backgroundColor: c.base },

    map: { backgroundColor: c.surfaceDim, overflow: 'hidden' },
    pin: {
      width: 46,
      height: 46,
      borderRadius: 23,
      borderWidth: 4,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000000',
      shadowOpacity: 0.25,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
      elevation: 4,
    },
    close: {
      position: 'absolute',
      left: 12,
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000000',
      shadowOpacity: 0.2,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
      elevation: 3,
    },
    directions: {
      position: 'absolute',
      left: 12,
      bottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime,
    },
    directionsText: { color: BRAND_COLORS.navy, fontSize: 13, fontWeight: '900' },
    credit: { position: 'absolute', right: 6, bottom: 4, fontSize: 9, color: c.textMuted },

    body: { paddingHorizontal: 16, paddingTop: 14 },
    badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
    badgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
    tag: { flex: 1, color: c.textMuted, fontSize: 13, fontWeight: '700' },
    title: { marginTop: 8, color: c.text, fontSize: 22, fontWeight: '900', lineHeight: 28 },
    facility: { marginTop: 2, color: c.textSecondary, fontSize: 15 },

    actions: { flexDirection: 'row', gap: 8, marginTop: 14 },
    action: {
      flex: 1,
      height: 42,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    actionOn: { borderColor: c.accent, backgroundColor: c.accentFill },
    actionText: { color: c.text, fontSize: 14, fontWeight: '800' },
    contactBox: { marginTop: 8, padding: 12, gap: 4, borderRadius: 14, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
    contactNote: { color: c.textMuted, fontSize: 13, marginBottom: 4 },
    contactRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
    contactText: { flex: 1, color: c.text, fontSize: 15, fontWeight: '700' },

    info: { marginTop: 16, borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, paddingHorizontal: 14 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
    rowLast: { borderBottomWidth: 0 },
    rowText: { flex: 1, minWidth: 0 },
    rowMain: { color: c.text, fontSize: 15, fontWeight: '700' },
    rowSub: { marginTop: 2, color: c.textSecondary, fontSize: 13 },
    verified: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, height: 22, borderRadius: 7, backgroundColor: c.surfaceDim },
    verifiedText: { color: c.textMuted, fontSize: 11, fontWeight: '700' },

    detailsBox: { paddingHorizontal: 16, paddingBottom: 16 },
    minorNote: { color: c.textSecondary, fontSize: 14, lineHeight: 20 },
    notice: { color: c.text, fontSize: 14, fontWeight: '700', marginBottom: 8 },
    section: { marginTop: 20, marginBottom: 8, color: c.textMuted, fontSize: 12, fontWeight: '900', letterSpacing: 1.2 },
    notes: { color: c.textBody, fontSize: 15, lineHeight: 21 },
    waiverBlock: { marginBottom: 10 },
    waiver: { borderRadius: 16, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, padding: 14 },
    waiverOnce: { color: c.textMuted, fontSize: 13, marginTop: 4 },
    waiverDoneRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18 },
    waiverDoneText: { color: c.textSecondary, fontSize: 14, fontWeight: '700', flex: 1 },
    waiverTitle: { color: c.text, fontSize: 15, fontWeight: '900' },
    waiverScroll: { maxHeight: 180, marginTop: 8 },
    waiverText: { color: c.textBody, fontSize: 14, lineHeight: 20 },
    waiverLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
    waiverLinkText: { color: c.accent, fontSize: 14, fontWeight: '800' },
    agreeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, paddingVertical: 4 },
    box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface },
    boxOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    agreeText: { flex: 1, color: c.text, fontSize: 15, fontWeight: '700' },

    footer: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.base, gap: 10 },
    error: { color: BRAND_COLORS.urgent, fontSize: 14, fontWeight: '700', textAlign: 'center' },
    inRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    inText: { color: c.text, fontSize: 15, fontWeight: '800', flexShrink: 1 },
    submit: { height: 52, borderRadius: 999, backgroundColor: BRAND_COLORS.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
    submitOff: { backgroundColor: c.surfaceDim, borderWidth: 1, borderColor: c.border },
    submitText: { color: BRAND_COLORS.navy, fontSize: 17, fontWeight: '900' },
    submitTextOff: { color: c.textMuted, fontSize: 15, fontWeight: '800' },
    submitGhost: { backgroundColor: c.surfaceDim, borderWidth: 1, borderColor: c.borderStrong },
    ghostText: { color: c.text },
    offerBox: { borderRadius: 16, borderWidth: 2, borderColor: BRAND_COLORS.lime, padding: 12, marginBottom: 10 },
    offerTitle: { color: c.text, fontSize: 16, fontWeight: '900' },
    offerClock: { color: BRAND_COLORS.urgent, fontSize: 18, fontWeight: '900', marginTop: 2, fontVariant: ['tabular-nums'] },
    boostBtn: { borderRadius: 16, backgroundColor: BRAND_COLORS.urgent, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center', marginBottom: 10 },
    boostText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
    boostSub: { color: '#FFFFFF', fontSize: 12, marginTop: 2 },
    passBtn: { marginTop: 8, height: 46, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center' },
    passText: { color: c.text, fontSize: 15, fontWeight: '800' },
  });
