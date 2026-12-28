import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthButton } from './AuthParts';
import { useAuthStore } from '../../stores/useAuthStore';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

/**
 * Shown to a guest who's looking around ("Explore open games & rosters first") when they try
 * something that needs an account: taking a spot, the waitlist, Teams, Profile, posting.
 * Get started opens sign up, Sign in opens sign in; Not now keeps them browsing.
 */
export const GuestSignInSheet: React.FC = () => {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const why = useAuthStore((s) => s.signInAsk);
  const close = useAuthStore((s) => s.closeSignInAsk);
  const stopBrowsing = useAuthStore((s) => s.stopBrowsing);
  return (
    <Modal visible={!!why} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: 16 + insets.bottom }]} testID="guest-sign-in">
        <View style={styles.grip} />
        <Text style={styles.title} accessibilityRole="header">
          Create a free account
        </Text>
        <Text style={styles.body}>{why}</Text>
        <View style={styles.buttons}>
          <AuthButton label="Get started" kind="strong" onPress={() => stopBrowsing('signUp')} testID="guest-sign-up" />
          <AuthButton label="Sign in" kind="outline" onPress={() => stopBrowsing('signIn')} testID="guest-sign-in-button" />
          <AuthButton label="Not now" kind="text" onPress={close} />
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: {
      backgroundColor: c.base,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginBottom: 14 },
    title: { color: c.text, fontSize: 22, fontWeight: '800', textAlign: 'center' },
    body: { color: c.textSecondary, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 8 },
    buttons: { gap: 10, marginTop: 20 },
  });
