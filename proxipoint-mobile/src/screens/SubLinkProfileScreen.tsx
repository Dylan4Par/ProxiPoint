import React, { useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '../components/common/KeyboardAwareScrollView';
import { Bell, BellRing, Check, ChevronRight, CircleCheck, Info, Minus, Pencil, Plus, Settings, X } from 'lucide-react-native';
import { useNavBarHeight } from '../components/discovery/BottomNavBar';
import { SportBall } from '../components/sublink/SportBall';
import { BRAND_COLORS } from '../lib/brand';
import { pickCoverPhoto } from '../lib/coverPhoto';
import type { MyProfile } from '../lib/myProfile';
import {
  ALERT_KIND_LABELS,
  ALL_ALERT_KINDS,
  TIER_CHOICES,
  WEEK_PILLS,
  WINDOW_PRESETS,
  alertSummary,
  nearestChoice,
  radiusChoices,
  radiusLabel,
  rangeLabel,
  sportChipLabel,
  timeLabel,
  windowLabel,
  type PlayerSport,
  type WindowDays,
} from '../lib/playerPrefs';
import { SPORT_PILLS, sportName } from '../lib/sublinkOpenings';
import { MAX_POSITIONS, SPORT_POSITIONS, togglePosition } from '../lib/findPlayers';
import { useUnits } from '../lib/units';
import { notificationsAllowed, pushRegistration, requestNotificationPermissions } from '../services/notifications';
import { registerSubLinkPush } from '../components/sublink/useSubLinkPush';
import { usePlayerPrefsStore } from '../stores/usePlayerPrefsStore';
import { useDetailsStore } from '../stores/useDetailsStore';
import { DetailsFields } from '../components/sublink/DetailsFields';
import { birthDateLabel, isMinor, looksLikeEmail, oldEnough } from '../lib/accountDetails';
import { useThemedStyles, type ThemeColors } from '../theme/ThemeContext';
import type { SkillTier } from '../types/sublink';
import { fetchPlan, sendPushTest, type PlanView } from '../services/sublinkApi';
import { useAuthStore } from '../stores/useAuthStore';
import { needsEmailCode } from '../lib/authForm';

interface Props {
  profile: MyProfile;
  /** "Erie, CO", shown after your handle. */
  placeLabel: string;
  /** From the server once players can be verified; the badge shows only when true. */
  verifiedPlayer?: boolean;
  unreadAlerts: number;
  onOpenAlerts: () => void;
  onOpenSettings: () => void;
  onChangeAvatar: (uri: string) => void;
  onChangeBio: (bio: string) => void;
}

/** Sports you can add (everything in the sport strip but "All"). */
const ADDABLE = SPORT_PILLS.filter((p) => p.id !== 'all');
const BIO_MAX = 160;

/**
 * SubLink's Profile: set up how captains and leagues reach you to fill their spots.
 *   1. You: photo, name, @handle · place, a line about how you play, Public / Private,
 *      and Verified Player once the server says so.
 *   2. Sports and Skill: your sports with your level (and your own rating, like 3.5).
 *   3. Sub & Game Alerts: the master switch, phone notification status, the days and times
 *      you can play, which kinds of openings alert you, and how far you'll go, ending with one
 *      sentence that says what you'll get.
 *   4. Your Details: birth date (18+), gender and phone, saved on the server.
 *   5. Help improve SubLink: the activity-sharing switch.
 * Settings save as you tap (on the phone for now; the server takes them with migration 031).
 */
// What the Public/Private toggle means (the ⓘ beside it).
const PUBLIC_NOTE =
  'Captains can find you with Find Players when you play their sport and have sub alerts on. They see your first name and last initial, @handle, sports, level, positions, rough distance and games played.';
const PRIVATE_NOTE = 'Only you see your sports and levels. Captains see your name when you take a spot.';

/** What the plan sheet lists: how much of each limit you're using. */
function planRows(plan: PlanView): Array<[string, string]> {
  const rows: Array<[string, string]> = [
    ['Spots you’re holding', `${plan.usage.claims} of ${plan.limits.claims}`],
    ['Sub requests open', `${plan.usage.requests} of ${plan.limits.requests}`],
    ['Teams', `${plan.usage.teams} of ${plan.limits.teams}`],
  ];
  if (plan.limits.events) rows.push(['Upcoming events at a time', `${plan.usage.events ?? 0} of ${plan.limits.events}`]);
  if (plan.limits.eventMaxSpots) rows.push(['Spots per event', `Up to ${plan.limits.eventMaxSpots}`]);
  if (plan.limits.boostsPerMonth) rows.push(['Urgent boosts this month', `${plan.limits.boostsPerMonth - plan.usage.boosts} left of ${plan.limits.boostsPerMonth}`]);
  if (plan.limits.smsPerMonth) rows.push(['Text reminders this month', `${plan.usage.sms} of ${plan.limits.smsPerMonth}`]);
  if (plan.limits.pings) rows.push(['Matching players alerted per post', `Up to ${plan.limits.pings}`]);
  return rows;
}

export const SubLinkProfileScreen: React.FC<Props> = ({
  profile,
  placeLabel,
  verifiedPlayer = false,
  unreadAlerts,
  onOpenAlerts,
  onOpenSettings,
  onChangeAvatar,
  onChangeBio,
}) => {
  const styles = useThemedStyles(makeStyles);
  const navHeight = useNavBarHeight();
  const units = useUnits();
  const { prefs, load, update, toggleDay, toggleKind, removeWindow, addWindow, putSport, removeSport } = usePlayerPrefsStore();
  const [sheet, setSheet] = useState<'window' | 'sport' | 'bio' | 'plan' | null>(null);
  const [editingSport, setEditingSport] = useState<PlayerSport | null>(null);
  const [pushOk, setPushOk] = useState<boolean | null>(null);
  // Registration runs at sign-in; look again shortly after the screen opens.
  useEffect(() => {
    const id = setTimeout(() => setPushReg(pushRegistration()), 2500);
    return () => clearTimeout(id);
  }, []);
  const [photoBusy, setPhotoBusy] = useState(false);
  // Your plan (plans.go). Shown here; bought and managed on sublink.team, not in the app.
  const [plan, setPlan] = useState<PlanView | null>(null);

  useEffect(() => {
    void load();
    void (async () => setPlan(await fetchPlan(await useAuthStore.getState().accessToken().catch(() => null))))();
  }, [load]);

  // Phone notification permission: check now and whenever the app comes back (from Settings).
  useEffect(() => {
    // Allowed but not registered yet (turned on in the phone's settings): register now, and show
    // this phone's current status rather than the one from when the app opened.
    const check = () =>
      void notificationsAllowed().then(async (ok) => {
        setPushOk(ok);
        if (ok && !pushRegistration().registered) await registerSubLinkPush();
        setPushReg(pushRegistration());
      });
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, []);

  // This phone's push registration, and the server's push test (what Expo and Google said).
  const [pushReg, setPushReg] = useState(pushRegistration());
  const [pushCheck, setPushCheck] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const checkPush = async () => {
    if (checking) return;
    setChecking(true);
    setPushCheck(null);
    await registerSubLinkPush();
    const reg = pushRegistration();
    setPushReg(reg);
    if (!reg.registered) {
      setPushCheck(reg.problem ?? 'This phone isn’t registered for notifications.');
      setChecking(false);
      return;
    }
    try {
      const out = await sendPushTest(await useAuthStore.getState().accessToken().catch(() => null));
      if (out.pushOff) setPushCheck('Push notifications are switched off on the server (SUBLINK_PUSH=off).');
      else if (!out.devices.length) setPushCheck('The server has no phone saved for your account. Close and reopen the app, then try again.');
      else
        setPushCheck(
          out.devices
            .map((d) => (d.result === 'delivered' ? 'Sent. It should appear in a few seconds.' : d.result === 'waiting' ? 'Sent; Google hasn’t answered yet.' : `Not delivered: ${d.result}`))
            .join('\n'),
        );
    } catch (e) {
      setPushCheck(e instanceof Error ? e.message : 'Couldn’t reach SubLink.');
    } finally {
      setChecking(false);
    }
  };

  const turnOnPush = async () => {
    const ok = await requestNotificationPermissions();
    setPushOk(ok);
    if (ok) {
      await registerSubLinkPush();
      setPushReg(pushRegistration());
    }
    // Already said no once: only the phone's settings can turn it on.
    if (!ok) void Linking.openSettings().catch(() => undefined);
  };

  const pickAvatar = async () => {
    if (photoBusy) return;
    setPhotoBusy(true);
    try {
      const photo = await pickCoverPhoto(); // square crop, shown as a circle
      if (photo) onChangeAvatar(photo.uri);
    } catch {
      // The picker said no or failed: keep the current photo.
    } finally {
      setPhotoBusy(false);
    }
  };

  const distance = (m: number) => radiusLabel(m, units);
  const radii = radiusChoices(units);
  const pickedRadius = nearestChoice(prefs.radiusM, radii);
  const handle = profile.handle.replace(/^@/, '');
  const initial = profile.displayName.trim().charAt(0).toUpperCase() || '?';

  const emailPending = useAuthStore((st) => needsEmailCode(st.session?.account));
  return (
    <View style={styles.screen}>
      <View style={styles.bar}>
        <Text style={styles.barTitle} accessibilityRole="header">
          Profile
        </Text>
        <TouchableOpacity
          style={styles.barButton}
          onPress={onOpenAlerts}
          accessibilityRole="button"
          accessibilityLabel={unreadAlerts ? `Alerts, ${unreadAlerts} unread` : 'Alerts'}
        >
          <Bell size={22} color={styles.ink2.color} />
          {unreadAlerts > 0 ? (
            <View style={styles.barBadge}>
              <Text style={styles.barBadgeText}>{unreadAlerts > 9 ? '9+' : unreadAlerts}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
        <TouchableOpacity style={styles.barButton} onPress={onOpenSettings} accessibilityRole="button" accessibilityLabel="Settings">
          <Settings size={22} color={styles.ink2.color} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: navHeight + 24 }]}>
        {/* "Do this later" after sign-up: the email still needs its code. */}
        {emailPending ? (
          <TouchableOpacity
            style={[styles.card, styles.emailCard]}
            onPress={() => useAuthStore.getState().setEmailCodeAsk(true)}
            accessibilityRole="button"
            testID="profile-confirm-email"
          >
            <Text style={styles.cardTitle}>Confirm your email</Text>
            <Text style={styles.detailLine}>Enter the 6-digit code we emailed you to take spots, join teams and post.</Text>
            <Text style={styles.emailLink}>Enter the code</Text>
          </TouchableOpacity>
        ) : null}
        {/* 1. You */}
        <View style={styles.card}>
          <View style={styles.visRow}>
            {/* Your plan: a pill that opens what it includes (bought and managed on sublink.team). */}
            {plan ? (
              <TouchableOpacity
                style={[styles.planPill, plan.plan === 'pro' && styles.planPillPro]}
                onPress={() => setSheet('plan')}
                accessibilityRole="button"
                accessibilityLabel={`${plan.plan === 'pro' ? 'Pro' : 'Free'} plan. See what it includes`}
                testID="plan-pill"
              >
                <Text style={[styles.planPillText, plan.plan === 'pro' && styles.planPillTextPro]}>
                  {plan.plan === 'pro' ? 'Pro' : 'Free plan'}
                </Text>
                <ChevronRight size={14} color={plan.plan === 'pro' ? BRAND_COLORS.navy : styles.muted.color} strokeWidth={2.6} />
              </TouchableOpacity>
            ) : null}
            <View style={styles.flex1} />
            <TouchableOpacity
              style={styles.infoBtn}
              onPress={() =>
                Alert.alert(prefs.isPublic ? 'Public profile' : 'Private profile', prefs.isPublic ? PUBLIC_NOTE : PRIVATE_NOTE)
              }
              accessibilityRole="button"
              accessibilityLabel="What captains can see"
              hitSlop={10}
              testID="profile-visibility-info"
            >
              <Info size={20} color={styles.muted.color} strokeWidth={2.2} />
            </TouchableOpacity>
          <View style={styles.visibility} accessibilityRole="radiogroup">
            {[true, false].map((pub) => {
              const on = prefs.isPublic === pub;
              return (
                <TouchableOpacity
                  key={String(pub)}
                  style={[styles.visOption, on && styles.visOptionOn]}
                  onPress={() => update({ isPublic: pub })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  {pub ? <View style={[styles.dot, !on && styles.dotOff]} /> : null}
                  <Text style={[styles.visText, on && styles.visTextOn]}>{pub ? 'Public Profile' : 'Private'}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          </View>

          <View style={styles.who}>
            <TouchableOpacity onPress={() => void pickAvatar()} accessibilityRole="button" accessibilityLabel="Change your photo" disabled={photoBusy}>
              {profile.avatarUri ? (
                <Image source={{ uri: profile.avatarUri }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarEmpty]}>
                  <Text style={styles.initial}>{initial}</Text>
                </View>
              )}
            </TouchableOpacity>
            <View style={styles.whoText}>
              <Text style={styles.name} numberOfLines={1}>
                {profile.displayName}
              </Text>
              <Text style={styles.handle} numberOfLines={1}>
                {`@${handle}${placeLabel ? ` · ${placeLabel}` : ''}`}
              </Text>
            </View>
          </View>

          <TouchableOpacity onPress={() => setSheet('bio')} accessibilityRole="button" accessibilityLabel="Edit your line about how you play">
            {profile.bio ? (
              <Text style={styles.bio}>{profile.bio}</Text>
            ) : (
              <View style={styles.bioEmpty}>
                <Pencil size={14} color={styles.muted.color} />
                <Text style={styles.bioEmptyText}>Add a line about how you play, like "Intermediate setter, free most weeknights."</Text>
              </View>
            )}
          </TouchableOpacity>

          {verifiedPlayer ? (
            <View style={styles.verified}>
              <Check size={14} color={styles.accent.color} strokeWidth={3} />
              <Text style={styles.verifiedText}>Verified Player</Text>
            </View>
          ) : null}
          {prefs.isPublic ? (
            <View style={styles.lookingRow}>
              <View style={styles.flex1}>
                <Text style={styles.lookingTitle}>Looking for a team</Text>
                <Text style={styles.visNote}>Show me to captains as a full-season free agent.</Text>
              </View>
              <Switch
                value={!!prefs.lookingForTeam}
                onValueChange={(v) => update({ lookingForTeam: v })}
                trackColor={{ false: styles.switchOff.color, true: styles.accent.color }}
                accessibilityLabel="Looking for a team"
                testID="profile-looking-for-team"
              />
            </View>
          ) : null}
        </View>

        {/* 2. Sports and Skill */}
        <View style={styles.card}>
          <View style={styles.headRow}>
            <Text style={styles.cardTitle}>Sports and Skill</Text>
            <TouchableOpacity
              style={styles.headAdd}
              onPress={() => {
                setEditingSport(null);
                setSheet('sport');
              }}
              accessibilityRole="button"
            >
              <Plus size={16} color={styles.accent.color} strokeWidth={2.6} />
              <Text style={styles.headAddText}>Add Sport</Text>
            </TouchableOpacity>
          </View>
          {prefs.sports.length === 0 ? (
            <Text style={styles.hint}>Add the sports you play. Captains and leagues looking for your level will reach you.</Text>
          ) : null}
          <View style={[styles.wrap, { marginTop: 10 }]}>
            {prefs.sports.map((s) => (
              <TouchableOpacity
                key={s.sport}
                style={styles.sportChip}
                onPress={() => {
                  setEditingSport(s);
                  setSheet('sport');
                }}
                accessibilityRole="button"
                accessibilityLabel={`${sportChipLabel(s, sportName)}. Edit`}
              >
                <SportBall sport={s.sport} size={22} cut={styles.sportChip.backgroundColor as string} />
                <Text style={styles.sportChipText}>{sportChipLabel(s, sportName)}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.addChip}
              onPress={() => {
                setEditingSport(null);
                setSheet('sport');
              }}
              accessibilityRole="button"
            >
              <Plus size={16} color={styles.muted.color} strokeWidth={2.4} />
              <Text style={styles.addText}>Add Sport</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. Sub & Game Alerts */}
        <View style={styles.card}>
          <View style={styles.headRow}>
            <Text style={styles.cardTitle}>Sub & Game Alerts</Text>
            <Text style={styles.switchLabel}>Notify me</Text>
            <Switch
              value={prefs.alertsOn}
              onValueChange={(alertsOn) => update({ alertsOn })}
              trackColor={{ false: styles.switchOff.color, true: BRAND_COLORS.lime }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Notify me when a sub is needed"
            />
          </View>

          {prefs.alertsOn && pushOk === false ? (
            <View style={styles.pushRow}>
              <BellRing size={18} color={BRAND_COLORS.urgent} />
              <Text style={styles.pushText}>Notifications are off on this phone, so alerts can't reach you.</Text>
              <TouchableOpacity style={styles.pushButton} onPress={() => void turnOnPush()} accessibilityRole="button">
                <Text style={styles.pushButtonText}>Turn on</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {pushOk ? (
            <View>
              <View style={[styles.pushRow, pushReg.registered && styles.pushRowOk]}>
                <Bell size={18} color={pushReg.registered ? styles.accent.color : BRAND_COLORS.urgent} />
                <Text style={styles.pushText}>
                  {pushReg.registered
                    ? 'This phone is set up for notifications.'
                    : pushReg.problem
                      ? `Not set up yet: ${pushReg.problem}`
                      : 'Checking this phone…'}
                </Text>
                <TouchableOpacity style={styles.pushButton} onPress={() => void checkPush()} disabled={checking} accessibilityRole="button" testID="push-test">
                  <Text style={styles.pushButtonText}>{checking ? 'Testing…' : 'Send a test'}</Text>
                </TouchableOpacity>
              </View>
              {pushCheck ? <Text style={styles.hint}>{pushCheck}</Text> : null}
            </View>
          ) : null}

          <View style={!prefs.alertsOn && styles.dimmed}>
            <Text style={styles.label}>ALERT DAYS</Text>
            <View style={styles.days}>
              {WEEK_PILLS.map(([day, letter, name]) => {
                const on = prefs.alertDays.includes(day);
                return (
                  <TouchableOpacity
                    key={day}
                    style={[styles.day, on && styles.dayOn]}
                    onPress={() => toggleDay(day)}
                    accessibilityRole="checkbox"
                    accessibilityLabel={name}
                    accessibilityState={{ checked: on }}
                  >
                    <Text style={[styles.dayText, on && styles.dayTextOn]}>{letter}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>TIME PREFERENCES</Text>
            <View style={styles.wrap}>
              {prefs.windows.map((w) => {
                const l = windowLabel(w);
                return (
                  <View key={w.id} style={styles.window}>
                    <View>
                      <Text style={styles.windowTitle}>{l.title}</Text>
                      <Text style={styles.windowRange}>{l.range}</Text>
                    </View>
                    <TouchableOpacity onPress={() => removeWindow(w.id)} accessibilityRole="button" accessibilityLabel={`Remove ${l.title} ${l.range}`} hitSlop={10}>
                      <X size={16} color={styles.muted.color} strokeWidth={2.4} />
                    </TouchableOpacity>
                  </View>
                );
              })}
              <TouchableOpacity style={styles.addChip} onPress={() => setSheet('window')} accessibilityRole="button">
                <Plus size={16} color={styles.muted.color} strokeWidth={2.4} />
                <Text style={styles.addText}>Add Window</Text>
              </TouchableOpacity>
            </View>
            {prefs.windows.length === 0 ? <Text style={styles.hint}>No windows: any time on your days.</Text> : null}

            <Text style={styles.label}>ALERT ME FOR</Text>
            <View style={styles.wrap}>
              {ALL_ALERT_KINDS.map((k) => {
                const on = prefs.alertKinds.includes(k);
                return (
                  <TouchableOpacity
                    key={k}
                    style={[styles.pill, on && styles.pillOn]}
                    onPress={() => toggleKind(k)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                  >
                    {on ? <Check size={14} color={BRAND_COLORS.navy} strokeWidth={3} /> : null}
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>{ALERT_KIND_LABELS[k]}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>HOW FAR I'LL GO</Text>
            <View style={styles.radiusRow}>
              {radii.map((m) => {
                const on = pickedRadius === m;
                return (
                  <TouchableOpacity
                    key={m}
                    style={[styles.radius, on && styles.pillOn]}
                    onPress={() => update({ radiusM: m })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>{distance(m)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.summary} accessibilityLiveRegion="polite">
            <Bell size={16} color={styles.accent.color} />
            <Text style={styles.summaryText}>{alertSummary(prefs, sportName, distance)}</Text>
          </View>
        </View>

        {/* 4. Your details: birth date (18+, once), gender, phone (saved on the server) */}
        <DetailsCard />

        {/* 5. Help improve SubLink: coarse activity, on by default, off removes your account from it */}
        <SharingCard />
      </ScrollView>

      <WindowSheet visible={sheet === 'window'} onClose={() => setSheet(null)} onAdd={(w) => {
          addWindow(w);
          setSheet(null);
        }} />
      <SportSheet
        visible={sheet === 'sport'}
        editing={editingSport}
        taken={prefs.sports.map((s) => s.sport)}
        onClose={() => setSheet(null)}
        onSave={(s) => {
          putSport(s);
          setSheet(null);
        }}
        onRemove={(sport) => {
          removeSport(sport);
          setSheet(null);
        }}
      />
      {plan ? (
        <Sheet visible={sheet === 'plan'} title={plan.plan === 'pro' ? 'SubLink Pro' : 'Your plan: Free'} onClose={() => setSheet(null)}>
          <View testID="plan-sheet">
            {planRows(plan).map(([label, value]) => (
              <View key={label} style={styles.planRow}>
                <Text style={styles.planLabel}>{label}</Text>
                <Text style={styles.planValue}>{value}</Text>
              </View>
            ))}
            {plan.renewsAt ? (
              <Text style={styles.hint}>
                {`${plan.cancelsAtEnd ? 'Ends' : 'Renews'} ${new Date(plan.renewsAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}.`}
              </Text>
            ) : null}
            <Text style={styles.hint}>
              {plan.plansOn
                ? 'Plans are bought and managed on sublink.team, not in the app.'
                : 'Launch special: everyone gets Pro’s limits for now. Plans are bought and managed on sublink.team.'}
            </Text>
            <TouchableOpacity
              style={styles.planButton}
              onPress={() => void Linking.openURL('https://sublink.team/plan').catch(() => undefined)}
              accessibilityRole="link"
            >
              <Text style={styles.planButtonText}>{plan.plan === 'pro' ? 'Manage on sublink.team' : 'See plans on sublink.team'}</Text>
            </TouchableOpacity>
          </View>
        </Sheet>
      ) : null}
      <BioSheet
        visible={sheet === 'bio'}
        bio={profile.bio}
        onClose={() => setSheet(null)}
        onSave={(bio) => {
          onChangeBio(bio);
          setSheet(null);
        }}
      />
    </View>
  );
};

/**
 * Your details: birth date (needed before joining or taking a spot; SubLink is 18+; set once),
 * gender (asked for Women's and Men's spots) and phone (for text alerts later). Only you see them.
 */
const DetailsCard: React.FC = () => {
  const styles = useThemedStyles(makeStyles);
  const details = useDetailsStore((st) => st.details);
  const refresh = useDetailsStore((st) => st.refresh);
  const save = useDetailsStore((st) => st.save);
  const sendGuardian = useDetailsStore((st) => st.sendGuardian);
  const [birthDate, setBirthDate] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    setPhone(details?.phone ?? '');
  }, [details?.phone]);
  const run = async (body: { birthDate?: string; gender?: string; phone?: string }, done: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await save(body);
      setMsg(done);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Text style={styles.cardTitle}>Your Details</Text>
      </View>
      {details?.birthDate ? (
        <Text style={styles.detailLine}>{`Date of birth: ${birthDateLabel(details.birthDate)}. Only you see it.`}</Text>
      ) : (
        <>
          <Text style={styles.detailNeed}>Add your date of birth to join teams and take spots (16 and over).</Text>
          <DetailsFields ask={['birthDate']} birthDate={birthDate} gender={null} onBirthDate={setBirthDate} onGender={() => undefined} />
          <TouchableOpacity
            style={[styles.detailSave, !(birthDate && oldEnough(birthDate, new Date())) && styles.detailSaveOff]}
            disabled={busy || !(birthDate && oldEnough(birthDate, new Date()))}
            onPress={() => birthDate && void run({ birthDate }, 'Saved.')}
            accessibilityRole="button"
          >
            <Text style={styles.detailSaveText}>Save date of birth</Text>
          </TouchableOpacity>
        </>
      )}
      {details?.minor ? (
        <View style={styles.detailGapTop}>
          <Text style={styles.detailLabel}>Parent or guardian</Text>
          <Text style={styles.detailHint}>
            {details.guardian?.status === 'approved'
              ? `Approved by ${details.guardian.email}. They co-sign each team or league waiver too, and captains see their email instead of yours.`
              : details.guardian?.status === 'pending'
                ? `Waiting for ${details.guardian.email} to approve. Until then you can’t join teams or take spots. The link lasts 7 days.`
                : 'You’re under 18, so a parent or guardian approves your account. We’ll email them a link to read and co-sign SubLink’s waiver.'}
          </Text>
          {details.guardian?.status !== 'approved' ? (
            <>
              <TextInput
                style={styles.detailInput}
                value={guardianEmail || details.guardian?.email || ''}
                onChangeText={setGuardianEmail}
                placeholder="parent@example.com"
                placeholderTextColor={styles.muted.color}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Parent or guardian's email"
              />
              <TouchableOpacity
                style={[styles.detailSave, !looksLikeEmail(guardianEmail || details.guardian?.email || '') && styles.detailSaveOff]}
                disabled={busy || !looksLikeEmail(guardianEmail || details.guardian?.email || '')}
                onPress={async () => {
                  setBusy(true);
                  setMsg(null);
                  try {
                    await sendGuardian(guardianEmail || details.guardian?.email || '');
                    setMsg('Sent.');
                  } catch (e) {
                    setMsg(e instanceof Error ? e.message : "Couldn't send that. Try again.");
                  } finally {
                    setBusy(false);
                  }
                }}
                accessibilityRole="button"
              >
                <Text style={styles.detailSaveText}>{details.guardian?.status === 'pending' ? 'Send again' : 'Email them'}</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      ) : null}
      {birthDate && isMinor(birthDate, new Date()) && !details?.birthDate ? (
        <Text style={styles.detailHint}>After saving, add your parent or guardian’s email here.</Text>
      ) : null}
      <View style={styles.detailGap} />
      <DetailsFields
        ask={['gender']}
        birthDate={null}
        gender={details?.gender ?? null}
        onBirthDate={() => undefined}
        onGender={(g) => void run({ gender: g }, 'Saved.')}
      />
      <Text style={[styles.detailLabel, styles.detailGapTop]}>Phone (optional)</Text>
      <TextInput
        style={styles.detailInput}
        value={phone}
        onChangeText={setPhone}
        onEndEditing={() => phone !== (details?.phone ?? '') && void run({ phone }, 'Saved.')}
        placeholder="(303) 555-0142"
        placeholderTextColor={styles.muted.color}
        keyboardType="phone-pad"
        maxLength={20}
        accessibilityLabel="Phone (optional)"
      />
      <Text style={styles.detailHint}>For text alerts, when they arrive. Not shown to anyone.</Text>
      {msg ? <Text style={styles.detailMsg}>{msg}</Text> : null}
    </View>
  );
};

/** "Help improve SubLink": what's recorded is the sport and a ~2 km area, kept 180 days. */
const SharingCard: React.FC = () => {
  const styles = useThemedStyles(makeStyles);
  const sharing = useDetailsStore((st) => st.sharing);
  const refreshSharing = useDetailsStore((st) => st.refreshSharing);
  const setSharing = useDetailsStore((st) => st.setSharing);
  const minor = useDetailsStore((st) => !!st.details?.minor);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    void refreshSharing();
  }, [refreshSharing]);
  if (sharing === null) return null; // signed out or not deployed yet
  const flip = async (on: boolean) => {
    setBusy(true);
    setMsg(null);
    try {
      await setSharing(on);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.card}>
      <View style={styles.headRow}>
        <Text style={styles.cardTitle}>Help improve SubLink</Text>
        <Switch
          value={sharing}
          disabled={busy}
          onValueChange={(on) => void flip(on)}
          accessibilityLabel="Use what I search for and join to improve SubLink"
          testID="profile-share-activity"
        />
      </View>
      <Text style={styles.detailHint}>
        Uses what you search for and join to show where players and teams need each other. We record the sport and a rough area
        (about 2 km), never your exact location, and keep the details for 180 days. Reports shared with leagues and facilities are
        totals only. Turn this off and we stop, and remove your account from what's already recorded.
        {minor ? ' Because you’re under 18, it’s off unless you turn it on.' : ''}
      </Text>
      {msg ? <Text style={styles.detailMsg}>{msg}</Text> : null}
    </View>
  );
};

/** Bottom sheet frame shared by the three sheets. */
const Sheet: React.FC<{ visible: boolean; title: string; onClose: () => void; children: React.ReactNode }> = ({ visible, title, onClose, children }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  // The keyboard covers the bottom of the screen: lift the sheet above it so you can see what you
  // type (Android: by the keyboard's height; iOS: KeyboardAvoidingView), like the city picker.
  const keyboardHeight = useKeyboardHeight();
  const lifted = Platform.OS === 'android' && keyboardHeight > 0;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.sheetWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.sheetBackdrop} onPress={onClose} accessibilityLabel="Close" />
        <View
          style={[styles.sheet, { paddingBottom: lifted ? 16 : 16 + insets.bottom }, lifted ? { marginBottom: keyboardHeight } : null]}
        >
          <View style={styles.grabber} />
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
              <X size={22} color={styles.muted.color} />
            </TouchableOpacity>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const DAY_CHOICES: Array<{ id: WindowDays; label: string }> = [
  { id: 'weeknights', label: 'Weeknights' },
  { id: 'weekends', label: 'Weekends' },
  { id: 'every_day', label: 'Every day' },
];
const STEP = 30;

/** Add a time window: a ready-made one, or your own days and hours (half-hour steps). */
const WindowSheet: React.FC<{ visible: boolean; onClose: () => void; onAdd: (w: { days: WindowDays; start: number; end: number }) => void }> = ({
  visible,
  onClose,
  onAdd,
}) => {
  const styles = useThemedStyles(makeStyles);
  const [days, setDays] = useState<WindowDays>('weeknights');
  const [start, setStart] = useState(18 * 60);
  const [end, setEnd] = useState(21 * 60);
  const stepper = (label: string, value: number, set: (v: number) => void, min: number, max: number) => (
    <View style={styles.stepper}>
      <Text style={styles.stepLabel}>{label}</Text>
      <TouchableOpacity style={styles.stepButton} onPress={() => set(Math.max(min, value - STEP))} accessibilityLabel={`${label} earlier`} disabled={value <= min}>
        <Minus size={18} color={styles.ink2.color} />
      </TouchableOpacity>
      <Text style={styles.stepValue}>{timeLabel(value)}</Text>
      <TouchableOpacity style={styles.stepButton} onPress={() => set(Math.min(max, value + STEP))} accessibilityLabel={`${label} later`} disabled={value >= max}>
        <Plus size={18} color={styles.ink2.color} />
      </TouchableOpacity>
    </View>
  );
  return (
    <Sheet visible={visible} title="Add a time window" onClose={onClose}>
      <Text style={styles.label}>QUICK PICKS</Text>
      <View style={styles.wrap}>
        {WINDOW_PRESETS.map((w) => {
          const l = windowLabel(w);
          return (
            <TouchableOpacity key={`${w.days}${w.start}`} style={styles.preset} onPress={() => onAdd(w)} accessibilityRole="button">
              <Text style={styles.windowTitle}>{l.title}</Text>
              <Text style={styles.windowRange}>{l.range}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={styles.label}>YOUR OWN</Text>
      <View style={styles.wrap}>
        {DAY_CHOICES.map((d) => (
          <TouchableOpacity key={d.id} style={[styles.pill, days === d.id && styles.pillOn]} onPress={() => setDays(d.id)} accessibilityRole="radio" accessibilityState={{ selected: days === d.id }}>
            <Text style={[styles.pillText, days === d.id && styles.pillTextOn]}>{d.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {stepper('From', start, (v) => setStart(Math.min(v, end - STEP)), 0, 24 * 60 - STEP)}
      {stepper('To', end, (v) => setEnd(Math.max(v, start + STEP)), STEP, 24 * 60)}
      <TouchableOpacity style={styles.primary} onPress={() => onAdd({ days, start, end })} accessibilityRole="button">
        <Text style={styles.primaryText}>{`Add ${windowLabel({ days, start, end }).title.toLowerCase()} ${rangeLabel(start, end)}`}</Text>
      </TouchableOpacity>
    </Sheet>
  );
};

/** Add a sport (pick it, then your level), or change or remove one you have. */
const SportSheet: React.FC<{
  visible: boolean;
  editing: PlayerSport | null;
  taken: string[];
  onClose: () => void;
  onSave: (s: PlayerSport) => void;
  onRemove: (sport: string) => void;
}> = ({ visible, editing, taken, onClose, onSave, onRemove }) => {
  const styles = useThemedStyles(makeStyles);
  const [sport, setSport] = useState<string | null>(null);
  const [tier, setTier] = useState<SkillTier>('rec');
  const [rating, setRating] = useState('');
  const [positions, setPositions] = useState<string[]>([]);
  const [wasVisible, setWasVisible] = useState(false);
  // Each time it opens: start from the sport being edited, or a blank pick.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setSport(editing?.sport ?? null);
      setTier(editing?.tier ?? 'rec');
      setRating(editing?.rating ?? '');
      setPositions(editing?.positions ?? []);
    }
  }
  const positionChoices = sport ? SPORT_POSITIONS[sport] ?? [] : [];
  const choices = ADDABLE.filter((p) => !taken.includes(p.id));
  return (
    <Sheet visible={visible} title={editing ? sportName(editing.sport) : sport ? `Add ${sportName(sport)}` : 'Add a sport'} onClose={onClose}>
      {!sport ? (
        <ScrollView style={{ maxHeight: 360 }}>
          <View style={styles.sportGrid}>
            {choices.map((p) => (
              <TouchableOpacity key={p.id} style={styles.sportPick} onPress={() => setSport(p.id)} accessibilityRole="button" accessibilityLabel={p.label}>
                <View style={styles.sportCircle}>
                  <SportBall sport={p.id} size={32} cut={styles.sportCircle.backgroundColor as string} />
                </View>
                <Text style={styles.sportPickText} numberOfLines={1}>
                  {p.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {choices.length === 0 ? <Text style={styles.hint}>You've added every sport.</Text> : null}
        </ScrollView>
      ) : (
        <>
          <Text style={styles.label}>YOUR LEVEL</Text>
          <View style={styles.tiers}>
            {TIER_CHOICES.map((t) => (
              <TouchableOpacity
                key={t.id}
                style={[styles.tier, tier === t.id && styles.pillOn]}
                onPress={() => setTier(t.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: tier === t.id }}
              >
                <Text style={[styles.pillText, tier === t.id && styles.pillTextOn]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>YOUR RATING (OPTIONAL)</Text>
          <TextInput
            value={rating}
            onChangeText={(v) => setRating(v.slice(0, 12))}
            placeholder={sport === 'pickleball' ? 'e.g. 3.5' : sport === 'volleyball' ? 'e.g. B/BB' : 'e.g. C league, 2.5'}
            placeholderTextColor={styles.faint.color}
            style={styles.input}
            maxLength={12}
            autoCapitalize="characters"
            accessibilityLabel="Your rating"
          />
          <Text style={styles.hint}>Shown on your sport, like "Pickleball · 3.5". Alerts go by your level.</Text>
          {positionChoices.length ? (
            <>
              <Text style={styles.label}>{`POSITIONS (UP TO ${MAX_POSITIONS}, OPTIONAL)`}</Text>
              <View style={styles.positionWrap}>
                {positionChoices.map((pos) => {
                  const on = positions.includes(pos.id);
                  return (
                    <TouchableOpacity
                      key={pos.id}
                      style={[styles.position, on && styles.pillOn]}
                      onPress={() => setPositions((cur) => togglePosition(cur, pos.id))}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                    >
                      <Text style={[styles.pillText, on && styles.pillTextOn]}>{pos.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.hint}>Captains looking for players can filter by position.</Text>
            </>
          ) : null}
          <TouchableOpacity
            style={styles.primary}
            onPress={() => onSave({ sport, tier, rating: rating.trim() || null, positions: positionChoices.length ? positions : [] })}
            accessibilityRole="button"
          >
            <Text style={styles.primaryText}>{editing ? 'Save' : `Add ${sportName(sport)}`}</Text>
          </TouchableOpacity>
          {editing ? (
            <TouchableOpacity style={styles.remove} onPress={() => onRemove(editing.sport)} accessibilityRole="button">
              <Text style={styles.removeText}>{`Remove ${sportName(editing.sport)}`}</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.remove} onPress={() => setSport(null)} accessibilityRole="button">
              <Text style={styles.backText}>Pick a different sport</Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </Sheet>
  );
};

const BioSheet: React.FC<{ visible: boolean; bio: string; onClose: () => void; onSave: (bio: string) => void }> = ({ visible, bio, onClose, onSave }) => {
  const styles = useThemedStyles(makeStyles);
  const [text, setText] = useState(bio);
  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setText(bio);
  }
  return (
    <Sheet visible={visible} title="How you play" onClose={onClose}>
      <TextInput
        value={text}
        onChangeText={(v) => setText(v.slice(0, BIO_MAX))}
        placeholder="Intermediate setter & 3.5 pickleball player. Always down for weeknight subs."
        placeholderTextColor={styles.faint.color}
        style={[styles.input, styles.bioInput]}
        multiline
        maxLength={BIO_MAX}
        autoFocus
        accessibilityLabel="A line about how you play"
      />
      <Text style={styles.count}>{`${text.length}/${BIO_MAX}`}</Text>
      <TouchableOpacity style={styles.primary} onPress={() => onSave(text.trim())} accessibilityRole="button">
        <CircleCheck size={18} color={BRAND_COLORS.navy} />
        <Text style={styles.primaryText}>Save</Text>
      </TouchableOpacity>
    </Sheet>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    ink2: { color: c.textBody },
    muted: { color: c.textMuted },
    faint: { color: c.textFaint },
    accent: { color: c.accent },
    switchOff: { color: c.borderStrong },
    screen: { flex: 1, backgroundColor: c.base },

    bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 16, paddingRight: 10, paddingTop: 6, paddingBottom: 8 },
    barTitle: { flex: 1, color: c.text, fontSize: 22, fontWeight: '900' },
    barButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
    barBadge: {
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
    barBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },

    content: { paddingHorizontal: 16, gap: 14 },
    card: { borderRadius: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, padding: 16 },
    emailCard: { borderColor: c.accent, borderWidth: 2 },
    emailLink: { color: c.accent, fontSize: 15, fontWeight: '900', marginTop: 10 },
    cardTitle: { flex: 1, color: c.text, fontSize: 18, fontWeight: '900' },
    detailLine: { color: c.textSecondary, fontSize: 14, marginTop: 4 },
    detailNeed: { color: c.text, fontSize: 14, fontWeight: '700', marginVertical: 6 },
    detailGap: { height: 14 },
    detailGapTop: { marginTop: 14 },
    detailLabel: { color: c.text, fontSize: 14, fontWeight: '700' },
    detailInput: {
      marginTop: 6,
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      color: c.text,
      fontSize: 15,
      backgroundColor: c.surface,
    },
    detailHint: { color: c.textMuted, fontSize: 12.5, marginTop: 6 },
    detailMsg: { color: c.textSecondary, fontSize: 13, marginTop: 10, fontWeight: '600' },
    detailSave: { marginTop: 10, alignSelf: 'flex-start', backgroundColor: BRAND_COLORS.lime, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
    detailSaveOff: { opacity: 0.5 },
    detailSaveText: { color: BRAND_COLORS.navy, fontWeight: '800' },
    headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },

    // You
    visRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10 },
    planPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surfaceDim,
    },
    planPillPro: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    planPillText: { color: c.text, fontSize: 13.5, fontWeight: '800' },
    planPillTextPro: { color: BRAND_COLORS.navy, fontWeight: '900' },
    planRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    planLabel: { flex: 1, color: c.textBody, fontSize: 14.5 },
    planValue: { color: c.text, fontSize: 14.5, fontWeight: '800' },
    planButton: { marginTop: 16, height: 46, borderRadius: 23, backgroundColor: BRAND_COLORS.lime, alignItems: 'center', justifyContent: 'center' },
    planButtonText: { color: BRAND_COLORS.navy, fontSize: 15, fontWeight: '900' },
    infoBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    visibility: { alignSelf: 'flex-end', flexDirection: 'row', padding: 3, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceDim },
    visOption: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 32, borderRadius: 9 },
    visOptionOn: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.borderStrong },
    dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#22C55E' },
    dotOff: { backgroundColor: c.textFaint },
    visText: { color: c.textMuted, fontSize: 14, fontWeight: '700' },
    visTextOn: { color: c.text, fontWeight: '800' },
    who: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 },
    avatar: { width: 72, height: 72, borderRadius: 36 },
    avatarEmpty: { backgroundColor: BRAND_COLORS.navy, alignItems: 'center', justifyContent: 'center' },
    initial: { color: BRAND_COLORS.lime, fontSize: 28, fontWeight: '900' },
    whoText: { flex: 1, minWidth: 0 },
    name: { color: c.text, fontSize: 24, fontWeight: '900' },
    handle: { marginTop: 2, color: c.textMuted, fontSize: 15 },
    bio: { marginTop: 14, color: c.textBody, fontSize: 16, lineHeight: 23 },
    bioEmpty: { flexDirection: 'row', gap: 8, marginTop: 14, padding: 12, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: c.borderStrong },
    bioEmptyText: { flex: 1, color: c.textMuted, fontSize: 14, lineHeight: 20 },
    verified: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 12, paddingHorizontal: 12, height: 30, borderRadius: 999, backgroundColor: c.accentFill },
    verifiedText: { color: c.accent, fontSize: 14, fontWeight: '800' },
    visNote: { marginTop: 12, color: c.textMuted, fontSize: 13, lineHeight: 18 },

    // Alerts
    switchLabel: { color: c.textBody, fontSize: 14, fontWeight: '700' },
    pushRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: 'rgba(249, 115, 22, 0.1)' },
    pushRowOk: { backgroundColor: c.accentTint },
    pushText: { flex: 1, color: c.text, fontSize: 13, lineHeight: 18 },
    pushButton: { paddingHorizontal: 12, height: 32, borderRadius: 999, backgroundColor: BRAND_COLORS.urgent, justifyContent: 'center' },
    pushButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
    dimmed: { opacity: 0.5 },
    label: { marginTop: 18, marginBottom: 8, color: c.textMuted, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
    days: { flexDirection: 'row', gap: 6 },
    day: { flex: 1, height: 40, borderRadius: 20, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center' },
    dayOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    dayText: { color: c.textMuted, fontSize: 15, fontWeight: '800' },
    dayTextOn: { color: BRAND_COLORS.navy, fontWeight: '900' },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    window: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingLeft: 14,
      paddingRight: 10,
      paddingVertical: 8,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: c.accent,
      backgroundColor: c.accentFill,
    },
    windowTitle: { color: c.textBody, fontSize: 13, fontWeight: '700' },
    windowRange: { color: c.text, fontSize: 15, fontWeight: '900' },
    addChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      minHeight: 44,
      borderRadius: 14,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: c.borderStrong,
    },
    addText: { color: c.textMuted, fontSize: 14, fontWeight: '800' },
    hint: { marginTop: 8, color: c.textMuted, fontSize: 13, lineHeight: 18 },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 36, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong },
    pillOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    pillText: { color: c.textBody, fontSize: 14, fontWeight: '700' },
    pillTextOn: { color: BRAND_COLORS.navy, fontWeight: '900' },
    radiusRow: { flexDirection: 'row', gap: 8 },
    radius: { flex: 1, height: 36, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center' },
    summary: { flexDirection: 'row', gap: 8, marginTop: 16, padding: 12, borderRadius: 14, backgroundColor: c.surfaceDim },
    summaryText: { flex: 1, color: c.textBody, fontSize: 14, lineHeight: 20 },

    // Sports
    headAdd: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    headAddText: { color: c.accent, fontSize: 15, fontWeight: '800' },
    sportChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingLeft: 10,
      paddingRight: 14,
      minHeight: 44,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: c.accent,
      backgroundColor: c.surface,
    },
    sportChipText: { color: c.text, fontSize: 15, fontWeight: '800' },

    // Sheets
    sheetWrap: { flex: 1, justifyContent: 'flex-end' },
    sheetBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: c.sheet, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8 },
    grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: c.borderStrong, marginBottom: 10 },
    sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
    sheetTitle: { color: c.text, fontSize: 18, fontWeight: '900' },
    preset: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: c.borderStrong },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
    stepLabel: { width: 48, color: c.textMuted, fontSize: 14, fontWeight: '800' },
    stepButton: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center' },
    stepValue: { minWidth: 92, textAlign: 'center', color: c.text, fontSize: 17, fontWeight: '900' },
    primary: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 18,
      height: 50,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    primaryText: { color: BRAND_COLORS.navy, fontSize: 16, fontWeight: '900' },
    remove: { alignItems: 'center', paddingVertical: 14 },
    removeText: { color: c.red, fontSize: 15, fontWeight: '800' },
    backText: { color: c.textMuted, fontSize: 15, fontWeight: '800' },
    sportGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14, paddingVertical: 8 },
    sportPick: { width: '25%', alignItems: 'center', gap: 6 },
    sportCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sportPickText: { maxWidth: '92%', color: c.textBody, fontSize: 12, fontWeight: '700' },
    tiers: { flexDirection: 'row', gap: 8 },
    positionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    position: { paddingHorizontal: 14, height: 36, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center' },
    lookingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
    lookingTitle: { color: c.text, fontSize: 15, fontWeight: '800' },
    flex1: { flex: 1 },
    tier: { flex: 1, height: 40, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, alignItems: 'center', justifyContent: 'center' },
    input: {
      height: 46,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
      color: c.text,
      fontSize: 16,
    },
    bioInput: { height: 110, paddingTop: 12, textAlignVertical: 'top', marginTop: 8 },
    count: { alignSelf: 'flex-end', marginTop: 6, color: c.textFaint, fontSize: 12 },
  });
