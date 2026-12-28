import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Keyboard, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Bell, Camera, Check, CircleX, LocateFixed, MapPin, Search, UserRound, X } from 'lucide-react-native';
import { AuthButton, AuthError, AuthField, AuthPage, AuthTitle } from '../../components/auth/AuthParts';
import { CircleCropHost } from '../../components/common/CircleCropHost';
import { PhotoPolicyHost } from '../../components/safety/PhotoPolicyHost';
import { SportIcon } from '../../components/sublink/SportIcon';
import { TravelSlider } from '../../components/auth/TravelSlider';
import { cityFromAddress } from '../../lib/cityFromAddress';
import {
  ONBOARDING_STEPS,
  authErrorMessage,
  cleanDisplayName,
  cleanHandle,
  handleProblem,
  isValidDisplayName,
  suggestHandle,
  type OnboardingStep,
} from '../../lib/authForm';
import { pickCoverPhoto } from '../../lib/coverPhoto';
import { cityAt, cityLabel, currentPosition, findCity, suggestCities, type CityPlace } from '../../lib/places';
import { SPORT_PILLS } from '../../lib/sublinkOpenings';
import { AuthError as ApiError, handleAvailable } from '../../services/authApi';
import { savePlayerPrefs, searchPlaces } from '../../services/sublinkApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { usePlayerPrefsStore } from '../../stores/usePlayerPrefsStore';
import { useTheme, useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import { APP_NAME } from '../../lib/brand';

/** The sports offered on "What sports do you play?", in Discover's order. */
const SPORT_CHOICES = SPORT_PILLS.filter((p) => p.id !== 'all') as Array<{ id: string; label: string }>;
/** The server keeps up to 12 sports per player. */
const SPORT_LIMIT = 12;
const MILE = 1609.34; // 50 mi is sent as 80 km, the most the server allows

/**
 * A city or ZIP the phone's geocoder couldn't find (the Android emulator, and some phones, have
 * none): ask the server's map search instead and read the town and state from the address.
 */
async function findCityOnline(text: string): Promise<CityPlace | null> {
  const token = await useAuthStore.getState().accessToken().catch(() => null);
  if (!token) return null;
  const found = await searchPlaces(text, token).catch(() => []);
  for (const place of found.filter((p) => p.source === 'osm')) {
    const city = cityFromAddress(place.address);
    if (city) return { ...city, latitude: place.lat, longitude: place.lng };
  }
  return null;
}
/** Shown under the search box before typing: the launch area first. */
const POPULAR_CITIES = ['Denver', 'Boulder', 'Erie', 'Westminster', 'Lafayette', 'Thornton', 'Fort Collins', 'Colorado Springs'];

/** Split a saved display name into first and last (the last word is the last name). */
function splitName(full: string | null | undefined): [string, string] {
  const words = (full ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return [words[0] ?? '', ''];
  return [words.slice(0, -1).join(' '), words[words.length - 1]];
}

/**
 * New accounts land here once, before Discover: a first and last name and @handle (required), where
 * they play and how far they'll travel, the sports they play (both skippable), then privacy
 * choices, all off except notifications. Sports and travel distance are the player's SubLink
 * settings (the same ones as Profile and sublink.team/me). Everything can
 * be changed later in Settings.
 */
export const OnboardingScreen: React.FC = () => {
  const styles = useThemedStyles(createStyles);
  const session = useAuthStore((s) => s.session);
  const finishOnboarding = useAuthStore((s) => s.finishOnboarding);
  const signOut = useAuthStore((s) => s.signOut);

  const [stepIndex, setStepIndex] = useState(0);
  const step = ONBOARDING_STEPS[stepIndex];

  const [firstName, setFirstName] = useState(() => splitName(session?.account.displayName)[0]);
  const [lastName, setLastName] = useState(() => splitName(session?.account.displayName)[1]);
  const displayName = cleanDisplayName(`${firstName.trim()} ${lastName.trim()}`).trim();
  const [handle, setHandle] = useState(session?.account.handle ?? '');
  // Until you edit the handle yourself, it follows your name.
  const [handleEdited, setHandleEdited] = useState(!!session?.account.handle);
  const [handleState, setHandleState] = useState<'idle' | 'checking' | 'free' | 'taken'>('idle');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [homeCity, setHomeCity] = useState<CityPlace | null>(null);
  const [travelMiles, setTravelMiles] = useState(15);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [sports, setSports] = useState<string[]>([]);
  const [trackLocation, setTrackLocation] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ---- Handle availability (debounced) -----------------------------------------------------
  const problem = handle ? handleProblem(handle) : null;
  const checkSeq = useRef(0);
  useEffect(() => {
    if (!handle || problem) {
      setHandleState('idle');
      return;
    }
    const seq = (checkSeq.current += 1);
    setHandleState('checking');
    const timer = setTimeout(() => {
      handleAvailable(handle, session?.account.handle)
        .then((free) => seq === checkSeq.current && setHandleState(free ? 'free' : 'taken'))
        .catch(() => seq === checkSeq.current && setHandleState('idle'));
    }, 400);
    return () => clearTimeout(timer);
  }, [handle, problem, session?.account.handle]);

  // Same picker and circle cropper as the Profile page (512px square, shown as a circle).
  const pickAvatar = async () => {
    if (photoBusy) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const photo = await pickCoverPhoto();
      if (photo) setAvatarUri(photo.uri);
    } catch {
      setPhotoError('Couldn’t load that photo. Try a different one.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const profileOk =
    isValidDisplayName(firstName) && isValidDisplayName(lastName) && !!handle && !problem && handleState === 'free';

  // "Use my current location": the city you're in now (only the city is saved).
  const useMyLocation = async () => {
    if (locating) return;
    setLocating(true);
    setLocateError(null);
    const fix = await currentPosition();
    if (!fix.ok) {
      setLocating(false);
      setLocateError(
        fix.reason === 'denied'
          ? `Location is off for ${APP_NAME}. Search your city instead, or allow it in your phone’s settings.`
          : 'Couldn’t get your location right now. Search your city instead.',
      );
      return;
    }
    const named = await cityAt(fix.latitude, fix.longitude);
    setHomeCity(named ?? { name: 'Your location', latitude: fix.latitude, longitude: fix.longitude });
    setLocating(false);
  };

  // ---- Navigation ----------------------------------------------------------------------------
  const back = () => {
    setError(null);
    if (stepIndex > 0) setStepIndex(stepIndex - 1);
  };
  const next = () => {
    setError(null);
    if (stepIndex < ONBOARDING_STEPS.length - 1) setStepIndex(stepIndex + 1);
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stepIndex === 0) return false;
      back();
      return true;
    });
    return () => sub.remove();
  });

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      await finishOnboarding({
        displayName,
        handle: cleanHandle(handle),
        homeCity,
        interestTags: [],
        trackLocation,
        countMeInInterests: false, // "Count me in" is turned off for now
        notifications,
      }, avatarUri);
      // Sports and travel distance are SubLink player settings: keep them on the phone and send
      // them to the server now, which uses them for sub alerts.
      const store = usePlayerPrefsStore.getState();
      store.update({
        radiusM: Math.min(80_000, Math.round(travelMiles * MILE)),
        sports: sports.map((sport) => ({ sport, tier: 'rec' as const, rating: null })),
      });
      const token = await useAuthStore.getState().accessToken().catch(() => null);
      if (token) void savePlayerPrefs(token, usePlayerPrefsStore.getState().prefs);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : 'unknown';
      setError(authErrorMessage(code));
      setBusy(false);
      if (code === 'handle_taken') {
        setHandleState('taken');
        setStepIndex(0);
      }
    }
  };

  // ---- Footer buttons ------------------------------------------------------------------------
  const last = stepIndex === ONBOARDING_STEPS.length - 1;
  const canContinue = step.id === 'profile' ? profileOk : true;
  const skippable =
    step.optional && ((step.id === 'home' && !homeCity) || (step.id === 'interests' && sports.length === 0));
  const footer = (
    <View style={styles.footerButtons}>
      <AuthButton
        label={last ? 'Start playing' : skippable ? 'Skip for now' : 'Continue'}
        kind={skippable ? 'secondary' : 'primary'}
        onPress={last ? () => void finish() : next}
        disabled={!canContinue}
        busy={busy}
        testID="onboarding-next"
      />
      {stepIndex === 0 ? (
        <AuthButton label="Use a different account" kind="text" onPress={() => void signOut()} />
      ) : null}
    </View>
  );

  return (
    <>
      <AuthPage
        testID={`onboarding-${step.id}`}
        onBack={stepIndex > 0 ? back : undefined}
        header={<Progress index={stepIndex} />}
        footer={footer}
      >
        <AuthError message={error} />
        {renderStep(step.id)}
      </AuthPage>
      {/* Photo rules (first upload) and the circle cropper for the profile photo. */}
      <PhotoPolicyHost />
      <CircleCropHost />
    </>
  );

  function renderStep(id: OnboardingStep) {
    switch (id) {
      case 'profile':
        return (
          <ProfileStep
            firstName={firstName}
            lastName={lastName}
            handle={handle}
            handleState={handleState}
            problem={problem}
            avatarUri={avatarUri}
            photoBusy={photoBusy}
            photoError={photoError}
            onPickAvatar={() => void pickAvatar()}
            onRemoveAvatar={() => setAvatarUri(null)}
            onFirst={(text) => {
              const name = cleanDisplayName(text);
              setFirstName(name);
              if (!handleEdited) setHandle(suggestHandle(`${name}${lastName}`, session?.account.email));
            }}
            onLast={(text) => {
              const name = cleanDisplayName(text);
              setLastName(name);
              if (!handleEdited) setHandle(suggestHandle(`${firstName}${name}`, session?.account.email));
            }}
            onHandle={(text) => {
              setHandleEdited(true);
              setHandle(cleanHandle(text));
            }}
          />
        );
      case 'home':
        return (
          <HomeStep
            city={homeCity}
            onPick={(place) => {
              setHomeCity(place);
              setLocateError(null);
            }}
            onLocate={() => void useMyLocation()}
            locating={locating}
            locateError={locateError}
            onClear={() => setHomeCity(null)}
            miles={travelMiles}
            onMiles={setTravelMiles}
          />
        );
      case 'interests':
        return (
          <SportsStep
            selected={sports}
            onToggle={(sport) =>
              setSports((current) =>
                current.includes(sport)
                  ? current.filter((x) => x !== sport)
                  : current.length >= SPORT_LIMIT
                    ? current
                    : [...current, sport],
              )
            }
          />
        );
      case 'privacy':
        return (
          <PrivacyStep
            trackLocation={trackLocation}
            notifications={notifications}
            onTrack={setTrackLocation}
            onNotifications={setNotifications}
          />
        );
    }
  }
};

// ---- Progress -------------------------------------------------------------------------------

const Progress: React.FC<{ index: number }> = ({ index }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View
      style={styles.progress}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${index + 1} of ${ONBOARDING_STEPS.length}`}
    >
      {ONBOARDING_STEPS.map((s, i) => (
        <View key={s.id} style={[styles.progressBar, i <= index && styles.progressBarOn]} />
      ))}
    </View>
  );
};

// ---- Steps ----------------------------------------------------------------------------------

const ProfileStep: React.FC<{
  firstName: string;
  lastName: string;
  handle: string;
  handleState: 'idle' | 'checking' | 'free' | 'taken';
  problem: string | null;
  avatarUri: string | null;
  photoBusy: boolean;
  photoError: string | null;
  onPickAvatar: () => void;
  onRemoveAvatar: () => void;
  onFirst: (text: string) => void;
  onLast: (text: string) => void;
  onHandle: (text: string) => void;
}> = ({
  firstName,
  lastName,
  handle,
  handleState,
  problem,
  avatarUri,
  photoBusy,
  photoError,
  onPickAvatar,
  onRemoveAvatar,
  onFirst,
  onLast,
  onHandle,
}) => {
  const styles = useThemedStyles(createStyles);
  const { colors: c } = useTheme();
  const initial = firstName.trim().charAt(0).toUpperCase();
  const handleHint =
    handleState === 'checking' ? (
      <Text style={styles.hint}>Checking…</Text>
    ) : handleState === 'free' ? (
      <View style={styles.hintRow}>
        <Check size={13} color={c.green} strokeWidth={3} />
        <Text style={[styles.hint, styles.hintOk]}>@{handle} is available</Text>
      </View>
    ) : (
      <Text style={styles.hint}>Letters, numbers, _ and -. People find and invite you by this.</Text>
    );
  return (
    <View>
      <AuthTitle
        title="What should people call you?"
        subtitle="This is how teams and players see you on rosters, pickup games, and sub requests."
      />
      <View style={styles.avatarRow}>
        <TouchableOpacity
          style={styles.avatar}
          onPress={onPickAvatar}
          disabled={photoBusy}
          accessibilityRole="button"
          accessibilityLabel={avatarUri ? 'Change profile photo' : 'Add profile photo'}
          testID="onboarding-photo"
        >
          {photoBusy ? (
            <ActivityIndicator color={c.accent} />
          ) : avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
          ) : initial ? (
            <Text style={styles.avatarText}>{initial}</Text>
          ) : (
            <UserRound size={26} color={c.accent} strokeWidth={2} />
          )}
          <View style={styles.avatarBadge}>
            <Camera size={12} color={c.onAccent} strokeWidth={2.4} />
          </View>
        </TouchableOpacity>
        <View style={styles.avatarCopy}>
          <TouchableOpacity onPress={onPickAvatar} disabled={photoBusy} hitSlop={8} accessibilityRole="button">
            <Text style={styles.avatarAction}>{avatarUri ? 'Change photo' : 'Add a photo'}</Text>
          </TouchableOpacity>
          {avatarUri ? (
            <TouchableOpacity onPress={onRemoveAvatar} hitSlop={8} accessibilityRole="button">
              <Text style={styles.avatarRemove}>Remove</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.avatarNote}>Optional. You can change it anytime from your profile.</Text>
          )}
          {photoError ? <Text style={styles.avatarError}>{photoError}</Text> : null}
        </View>
      </View>
      <AuthField
        label="First name"
        value={firstName}
        onChangeText={onFirst}
        placeholder="e.g. Sam"
        autoCapitalize="words"
        autoComplete="name-given"
        textContentType="givenName"
        maxLength={20}
        testID="onboarding-first-name"
      />
      <AuthField
        label="Last name"
        value={lastName}
        onChangeText={onLast}
        placeholder="e.g. Rivera"
        autoCapitalize="words"
        autoComplete="name-family"
        textContentType="familyName"
        maxLength={19}
        testID="onboarding-last-name"
      />
      <AuthField
        label="Username / handle"
        prefix="@"
        value={handle}
        onChangeText={onHandle}
        placeholder="samrivera"
        autoComplete="username"
        textContentType="username"
        maxLength={20}
        error={problem ?? (handleState === 'taken' ? 'That handle is taken. Try another.' : null)}
        hint={handleHint}
        testID="onboarding-handle"
      />
    </View>
  );
};

const HomeStep: React.FC<{
  city: CityPlace | null;
  onPick: (place: CityPlace) => void;
  onLocate: () => void;
  locating: boolean;
  locateError: string | null;
  onClear: () => void;
  miles: number;
  onMiles: (miles: number) => void;
}> = ({ city, onPick, onLocate, locating, locateError, onClear, miles, onMiles }) => {
  const styles = useThemedStyles(createStyles);
  const { colors: c } = useTheme();
  // The city search lives on the page: tap the box and the list opens right under it.
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState<string | null>(null);
  const input = useRef<TextInput>(null);
  const text = query.trim();
  const list = text
    ? suggestCities(text, 6)
    : POPULAR_CITIES.map((name) => suggestCities(name, 1)[0]).filter((p): p is CityPlace => !!p);

  // A whole ZIP: look it up right away (no need to press Search).
  const searchRef = useRef<() => Promise<void>>(async () => undefined);
  useEffect(() => {
    if (/^\d{5}$/.test(text)) void searchRef.current();
  }, [text]);

  const choose = (place: CityPlace) => {
    onPick(place);
    setQuery('');
    setNotFound(null);
    setOpen(false);
    input.current?.blur();
    Keyboard.dismiss();
  };
  // Enter, or "Search for …": any city or ZIP, through the phone's geocoder.
  const search = async () => {
    if (!text || searching) return;
    const quick = suggestCities(text, 1)[0];
    if (quick && quick.name.toLowerCase() === text.toLowerCase().replace(/,.*$/, '')) return choose(quick);
    setSearching(true);
    setNotFound(null);
    const found = (await findCity(text)) ?? (await findCityOnline(text));
    setSearching(false);
    if (found) choose(found);
    else setNotFound(`Couldn’t find “${text}”. Try the city name, e.g. “Erie, CO”.`);
  };
  searchRef.current = search;

  return (
    <View>
      <AuthTitle
        title="Where do you play?"
        subtitle="We’ll show leagues, pickup games, and sub requests near your area. Only your city is saved."
      />
      {city && !open ? (
        <View style={styles.cityCard}>
          <MapPin size={20} color={c.accent} strokeWidth={2.2} />
          <Text style={styles.cityName}>{cityLabel(city)}</Text>
          <TouchableOpacity onPress={onClear} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear your area">
            <X size={18} color={c.textMuted} />
          </TouchableOpacity>
        </View>
      ) : null}
      <View style={[styles.searchBox, open && styles.searchBoxOpen]}>
        <Search size={20} color={c.textMuted} strokeWidth={2} />
        <TextInput
          ref={input}
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            setNotFound(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onSubmitEditing={() => void search()}
          placeholder={city ? 'Search a different city or ZIP…' : 'Search your city or ZIP…'}
          placeholderTextColor={c.textMuted}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          style={styles.searchInput}
          accessibilityLabel="Search your city or ZIP"
          testID="onboarding-city-search"
        />
        {searching ? (
          <ActivityIndicator color={c.accent} />
        ) : query ? (
          <TouchableOpacity onPress={() => setQuery('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear search">
            <CircleX size={18} color={c.textMuted} strokeWidth={2} />
          </TouchableOpacity>
        ) : null}
      </View>
      {open ? (
        <View style={styles.cityList} testID="onboarding-city-list">
          {!text ? <Text style={styles.cityListLabel}>POPULAR NEAR YOU</Text> : null}
          {list.map((place) => (
            <TouchableOpacity key={cityLabel(place)} style={styles.cityRow} onPress={() => choose(place)} accessibilityRole="button">
              <MapPin size={18} color={c.textSecondary} strokeWidth={2} />
              <Text style={styles.cityRowText} numberOfLines={1}>
                {cityLabel(place)}
              </Text>
            </TouchableOpacity>
          ))}
          {text ? (
            <TouchableOpacity style={styles.cityRow} onPress={() => void search()} accessibilityRole="button">
              <Search size={18} color={c.accent} strokeWidth={2.2} />
              <Text style={[styles.cityRowText, styles.cityRowAccent]} numberOfLines={1}>
                {`Search for “${text}”`}
              </Text>
            </TouchableOpacity>
          ) : null}
          {notFound ? <Text style={[styles.avatarError, styles.cityNotFound]}>{notFound}</Text> : null}
          <TouchableOpacity
            style={[styles.cityRow, styles.cityRowLast]}
            onPress={() => {
              setOpen(false);
              setQuery('');
              Keyboard.dismiss();
              onLocate();
            }}
            disabled={locating}
            accessibilityRole="button"
            testID="onboarding-locate"
          >
            {locating ? <ActivityIndicator color={c.accent} /> : <LocateFixed size={18} color={c.accent} strokeWidth={2.2} />}
            <Text style={[styles.cityRowText, styles.cityRowAccent]}>Use my current location</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          style={styles.locate}
          onPress={onLocate}
          disabled={locating}
          accessibilityRole="button"
          accessibilityState={{ busy: locating }}
          testID="onboarding-locate"
        >
          {locating ? <ActivityIndicator color={c.accent} /> : <LocateFixed size={20} color={c.accent} strokeWidth={2.2} />}
          <Text style={styles.locateText}>Use my current location</Text>
        </TouchableOpacity>
      )}
      {locateError ? <Text style={styles.avatarError}>{locateError}</Text> : null}
      <Text style={styles.section}>HOW FAR WILL YOU TRAVEL?</Text>
      <TravelSlider miles={miles} onChange={onMiles} testID="onboarding-travel" />
    </View>
  );
};

const SportsStep: React.FC<{ selected: string[]; onToggle: (sport: string) => void }> = ({ selected, onToggle }) => {
  const styles = useThemedStyles(createStyles);
  const { colors: c } = useTheme();
  const full = selected.length >= SPORT_LIMIT;
  return (
    <View>
      <AuthTitle
        title="What sports do you play?"
        subtitle="Select sports you play, sub for, or want to discover. Pick a few to set up your feed."
      />
      <View style={styles.chips}>
        {SPORT_CHOICES.map(({ id, label }) => {
          const on = selected.includes(id);
          return (
            <TouchableOpacity
              key={id}
              style={[styles.chip, on && styles.chipOn, full && !on && styles.chipOff]}
              onPress={() => onToggle(id)}
              disabled={full && !on}
              accessibilityRole="checkbox"
              accessibilityLabel={label}
              accessibilityState={{ checked: on, disabled: full && !on }}
              testID={`onboarding-sport-${id}`}
            >
              <SportIcon sport={id} size={18} color={on ? c.accent : c.textSecondary} cut={on ? c.accentTint : c.surface} />
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {selected.length ? (
        <Text style={styles.count}>
          {selected.length} picked{full ? ' · that’s the most you can pick' : ''}. You can set your level for each in Profile.
        </Text>
      ) : null}
    </View>
  );
};

const PrivacyStep: React.FC<{
  trackLocation: boolean;
  notifications: boolean;
  onTrack: (on: boolean) => void;
  onNotifications: (on: boolean) => void;
}> = ({ trackLocation, notifications, onTrack, onNotifications }) => {
  const styles = useThemedStyles(createStyles);
  return (
    <View>
      <AuthTitle
        title="You’re in control"
        subtitle="Permissions are off unless you enable them. Change any of these later in Settings."
      />
      <ChoiceRow
        Icon={LocateFixed}
        title="Follow my location on the map"
        body="Find games and roster openings right where you are. When off, defaults to your set area."
        value={trackLocation}
        onChange={onTrack}
        testID="onboarding-track"
      />
      <ChoiceRow
        Icon={Bell}
        title="Game & Sub Alerts"
        body="Get notified for game invites, substitute requests, and team replies."
        value={notifications}
        onChange={onNotifications}
        testID="onboarding-notifications"
      />
      <Text style={styles.privacyNote}>Your phone will ask before {APP_NAME} uses your location or sends notifications.</Text>
    </View>
  );
};

const ChoiceRow: React.FC<{
  Icon: typeof Bell;
  title: string;
  body: string;
  value: boolean;
  onChange: (on: boolean) => void;
  testID?: string;
}> = ({ Icon, title, body, value, onChange, testID }) => {
  const styles = useThemedStyles(createStyles);
  const { colors: c } = useTheme();
  return (
    <View style={styles.choice}>
      <View style={styles.choiceIcon}>
        <Icon size={18} color={c.accent} strokeWidth={2.2} />
      </View>
      <View style={styles.choiceText}>
        <Text style={styles.choiceTitle}>{title}</Text>
        <Text style={styles.choiceBody}>{body}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: c.borderStrong, true: c.accentTrack }}
        thumbColor={value ? c.accent : c.textMuted}
        accessibilityLabel={title}
        testID={testID}
      />
    </View>
  );
};

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    footerButtons: { gap: 2, marginBottom: 4 },
    progress: { flexDirection: 'row', gap: 6, width: 160 },
    progressBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: c.border },
    progressBarOn: { backgroundColor: c.accent },
    avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 20 },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: c.accentTint,
      borderWidth: 1,
      borderColor: c.accentBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { color: c.accent, fontSize: 22, fontWeight: '800' },
    avatarImage: { width: 56, height: 56, borderRadius: 28 },
    avatarBadge: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: c.accent,
      borderWidth: 2,
      borderColor: c.base,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarCopy: { flex: 1, gap: 3 },
    avatarAction: { color: c.accent, fontSize: 15, fontWeight: '700' },
    avatarRemove: { color: c.textMuted, fontSize: 13, fontWeight: '600' },
    avatarNote: { color: c.textMuted, fontSize: 13, lineHeight: 18 },
    avatarError: { color: c.red, fontSize: 12, lineHeight: 16 },
    hint: { color: c.textMuted, fontSize: 12, marginTop: 6 },
    hintRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 },
    hintOk: { color: c.green, marginTop: 0, fontWeight: '700' },
    cityCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 16,
      borderRadius: 14,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.accentBorder,
      marginBottom: 12,
    },
    cityName: { flex: 1, color: c.text, fontSize: 17, fontWeight: '700' },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      height: 54,
      paddingHorizontal: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.borderStrong,
      backgroundColor: c.surface,
    },
    searchBoxOpen: { borderColor: c.accent, borderWidth: 1.5 },
    searchInput: { flex: 1, color: c.text, fontSize: 16, paddingVertical: 0 },
    cityList: {
      marginTop: 8,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
      overflow: 'hidden',
    },
    cityListLabel: { color: c.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 0.8, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
    cityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      minHeight: 48,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    cityRowLast: { borderBottomWidth: 0 },
    cityRowText: { flex: 1, color: c.text, fontSize: 15, fontWeight: '600' },
    cityRowAccent: { color: c.accent, fontWeight: '700' },
    cityNotFound: { paddingHorizontal: 16, paddingVertical: 8 },
    locate: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      height: 52,
      borderRadius: 26,
      marginTop: 12,
      backgroundColor: c.accentWash,
    },
    locateText: { color: c.accent, fontSize: 16, fontWeight: '700' },
    section: { color: c.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 28, marginBottom: 10 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },
    chipOn: { borderColor: c.accent, backgroundColor: c.accentTint },
    chipOff: { opacity: 0.4 },
    chipText: { color: c.textSecondary, fontSize: 14, fontWeight: '600' },
    chipTextOn: { color: c.accent },
    count: { color: c.textMuted, fontSize: 13, marginTop: 14 },
    choice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    choiceIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: c.accentTint,
      alignItems: 'center',
      justifyContent: 'center',
    },
    choiceText: { flex: 1, gap: 3 },
    choiceTitle: { color: c.text, fontSize: 15, fontWeight: '700' },
    choiceBody: { color: c.textMuted, fontSize: 13, lineHeight: 18 },
    privacyNote: { color: c.textFaint, fontSize: 12, lineHeight: 17, marginTop: 16 },
  });
