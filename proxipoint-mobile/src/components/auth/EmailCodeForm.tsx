import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '../common/KeyboardAwareScrollView';
import { X } from 'lucide-react-native';
import { AuthButton, AuthError, AuthField, AuthPage, AuthTitle } from './AuthParts';
import { authErrorMessage, cleanEmailCode, isValidEmail } from '../../lib/authForm';
import { AuthError as ApiError, changeUnconfirmedEmail, sendEmailCode, verifyEmailCode } from '../../services/authApi';
import { setEmailUnconfirmedHandler } from '../../services/sublinkApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

const messageFor = (e: unknown) => authErrorMessage(e instanceof ApiError ? e.code : 'unknown');

/**
 * The 6-digit code from the sign-up email (the server's accounts/emailcode.go): type it, send a
 * new one (once a minute), or fix a mistyped address. onDone runs once the email is confirmed.
 */
export const EmailCodeForm: React.FC<{ onDone: () => void; onLater?: () => void; laterLabel?: string }> = ({ onDone, onLater, laterLabel }) => {
  const styles = useThemedStyles(makeStyles);
  const email = useAuthStore((s) => s.session?.account.email ?? '');
  const authed = useAuthStore((s) => s.authed);
  const updateAccount = useAuthStore((s) => s.updateAccount);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Seconds before "Send a new code" works again (sign-up just sent one).
  const [wait, setWait] = useState(60);
  const [changing, setChanging] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const input = useRef<TextInput>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Already confirmed (another device, or the website): just carry on.
  const markConfirmed = async () => {
    const account = useAuthStore.getState().session?.account;
    if (account) await updateAccount({ ...account, emailConfirmed: true });
    onDone();
  };

  const confirm = async (typed = code) => {
    const digits = cleanEmailCode(typed);
    if (!digits) {
      setError('Enter the 6 digits from the email.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const account = await authed((token) => verifyEmailCode(token, digits));
      await updateAccount(account);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'already_confirmed') return void (await markConfirmed());
      setError(messageFor(e));
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(null);
    try {
      const out = await authed((token) => sendEmailCode(token));
      setWait(out.resendIn);
      setNote(out.resendIn >= 55 ? `New code sent to ${out.sentTo}.` : null);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'already_confirmed') return void (await markConfirmed());
      setError(messageFor(e));
    }
  };

  const saveEmail = async () => {
    if (!isValidEmail(newEmail.trim())) {
      setError('Check the email address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const out = await authed((token) => changeUnconfirmedEmail(token, newEmail));
      await updateAccount(out.account);
      setChanging(false);
      setNewEmail('');
      setCode('');
      setWait(60);
      setNote(`New code sent to ${out.sentTo}.`);
      input.current?.focus();
    } catch (e) {
      setError(messageFor(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Text style={styles.lead}>
        We sent a 6-digit code to <Text style={styles.strong}>{email}</Text>. Enter it to take spots, join teams and post.
      </Text>
      <AuthField
        ref={input}
        label="CODE"
        value={code}
        onChangeText={(t) => {
          const v = t.replace(/[^\d ]/g, '').slice(0, 7);
          setCode(v);
          // All 6 digits typed, pasted or autofilled: confirm straight away.
          if (cleanEmailCode(v) && !busy) void confirm(v);
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={7}
        autoFocus
        placeholder="123456"
        style={styles.code}
        testID="email-code"
      />
      <AuthError message={error} />
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <AuthButton label="Confirm" onPress={() => void confirm()} busy={busy && !changing} testID="email-code-confirm" />

      <View style={styles.links}>
        <TouchableOpacity onPress={() => void resend()} disabled={wait > 0} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.link, wait > 0 && styles.linkOff]}>{wait > 0 ? `Send a new code (${wait}s)` : 'Send a new code'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setChanging((v) => !v)} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.link}>Wrong email?</Text>
        </TouchableOpacity>
      </View>
      {changing ? (
        <View style={styles.change}>
          <AuthField
            label="YOUR EMAIL"
            value={newEmail}
            onChangeText={setNewEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="you@example.com"
          />
          <AuthButton label="Send the code there" kind="secondary" onPress={() => void saveEmail()} busy={busy && changing} />
        </View>
      ) : null}
      <Text style={styles.hint}>Not there? Check spam or promotions. A code works for 15 minutes.</Text>
      {onLater ? <AuthButton label={laterLabel ?? 'Later'} kind="text" onPress={onLater} testID="email-code-later" /> : null}
    </View>
  );
};

/** Right after sign-up, before the profile questions. "Do this later" lets them look around first. */
export const EmailCodePage: React.FC<{ onLater: () => void }> = ({ onLater }) => (
  <AuthPage testID="auth-email-code">
    <AuthTitle title="Check your email" subtitle="One quick step so captains and teammates know you’re real." />
    <EmailCodeForm onDone={() => undefined} onLater={onLater} laterLabel="Do this later" />
  </AuthPage>
);

/** Opened when a SubLink action needs a confirmed email (the server's "email_unconfirmed"). */
export const EmailCodeSheet: React.FC<{ onClose: () => void; onDone: () => void }> = ({ onClose, onDone }) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  // Lift the sheet above the keyboard so what you type stays in view.
  const kb = useKeyboardHeight();
  const lifted = Platform.OS === 'android' && kb > 0;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: lifted ? 16 : 16 + insets.bottom }, lifted ? { marginBottom: kb } : null]} testID="email-code-sheet">
          <View style={styles.head}>
            <Text style={styles.title}>Confirm your email</Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
              <X size={22} color={styles.hint.color} />
            </TouchableOpacity>
          </View>
          <EmailCodeForm onDone={onDone} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/**
 * Signed in: opens the code sheet when a SubLink action answers "email_unconfirmed", then says
 * to try again. Mounted next to Discover.
 */
export const EmailCodeAsk: React.FC = () => {
  const ask = useAuthStore((s) => s.emailCodeAsk);
  const setAsk = useAuthStore((s) => s.setEmailCodeAsk);
  const [done, setDone] = useState(false);
  useEffect(() => {
    setEmailUnconfirmedHandler(() => useAuthStore.getState().setEmailCodeAsk(true));
    return () => setEmailUnconfirmedHandler(null);
  }, []);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(false), 2600);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <>
      {ask ? (
        <EmailCodeSheet
          onClose={() => setAsk(false)}
          onDone={() => {
            setAsk(false);
            setDone(true);
          }}
        />
      ) : null}
      {done ? <ConfirmedToast /> : null}
    </>
  );
};

const ConfirmedToast: React.FC = () => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.toast, { bottom: insets.bottom + 90 }]} pointerEvents="none" accessibilityLiveRegion="polite">
      <Text style={styles.toastText}>Email confirmed. Try that again.</Text>
    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    lead: { color: c.textBody, fontSize: 15, lineHeight: 21, marginBottom: 18 },
    strong: { color: c.text, fontWeight: '800' },
    code: { fontSize: 24, letterSpacing: 6, fontVariant: ['tabular-nums'] },
    note: { color: c.accent, fontSize: 13.5, fontWeight: '700', marginBottom: 10 },
    links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
    link: { color: c.accent, fontSize: 14, fontWeight: '800' },
    linkOff: { color: c.textMuted },
    change: { marginTop: 14 },
    hint: { color: c.textMuted, fontSize: 12.5, marginTop: 14, lineHeight: 17 },
    wrap: { flex: 1, justifyContent: 'flex-end' },
    // Edge to edge, written out (absoluteFillObject was removed in newer React Native).
    backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: c.sheet, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 16 },
    head: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    title: { flex: 1, color: c.text, fontSize: 20, fontWeight: '900' },
    toast: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
    toastText: {
      color: '#FFFFFF',
      backgroundColor: 'rgba(1,21,48,0.92)',
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 999,
      overflow: 'hidden',
      fontSize: 14,
      fontWeight: '700',
    },
  });
