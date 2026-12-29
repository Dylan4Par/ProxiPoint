import React, { useEffect } from 'react';
import { View } from 'react-native';
import { DiscoverScreen } from '../../src/screens/DiscoverScreen';
import { AuthFlow } from '../../src/screens/auth/AuthFlow';
import { GuestSignInSheet } from '../../src/components/auth/GuestSignInSheet';
import { EmailCodeAsk } from '../../src/components/auth/EmailCodeForm';
import { useAuthStore } from '../../src/stores/useAuthStore';
import { useColors } from '../../src/theme/ThemeContext';

/**
 * Signed in and onboarded: Discover. Otherwise: welcome / sign in / sign up / onboarding, or, for
 * a guest who chose "Explore open games & rosters first", Discover and the map without an account
 * (anything that needs one asks them to sign up).
 */
export default function TabOneScreen() {
  const status = useAuthStore((s) => s.status);
  const browsing = useAuthStore((s) => s.browsing);
  const hydrate = useAuthStore((s) => s.hydrate);
  const colors = useColors();
  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // The launch animation covers this brief read of the saved session.
  if (status === 'loading') return <View style={{ flex: 1, backgroundColor: colors.base }} />;
  if (status === 'signedOut' && browsing)
    return (
      <>
        <DiscoverScreen />
        <GuestSignInSheet />
      </>
    );
  if (status !== 'signedIn') return <AuthFlow />;
  return (
    <>
      <DiscoverScreen />
      {/* An action that needs a confirmed email opens the code sheet. */}
      <EmailCodeAsk />
    </>
  );
}
