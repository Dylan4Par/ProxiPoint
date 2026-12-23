import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { WhenChip } from '../discovery/WhenChip';
import { BRAND_COLORS } from '../../lib/brand';
import { GENDER_CHOICES, birthDateLabel, signupMaxDate, type DetailNeed, type Gender } from '../../lib/accountDetails';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';

/**
 * Birth date, gender and (for a 16- or 17-year-old) a parent or guardian's email, for the join
 * screen (what a spot needs first) and Profile. Only the fields in `ask` show. Values are
 * YYYY-MM-DD, a Gender and an email; the parent saves them.
 */
export const DetailsFields: React.FC<{
  ask: DetailNeed[];
  birthDate: string | null;
  gender: Gender | null;
  onBirthDate: (ymd: string) => void;
  onGender: (g: Gender) => void;
  /** Hide "Prefer not to say" (a Women's or Men's spot needs an answer). */
  genderRequired?: boolean;
  guardianEmail?: string;
  onGuardianEmail?: (email: string) => void;
}> = ({ ask, birthDate, gender, onBirthDate, onGender, genderRequired, guardianEmail, onGuardianEmail }) => {
  const styles = useThemedStyles(createStyles);
  const max = signupMaxDate(new Date());
  const shown = birthDate ? new Date(`${birthDate}T12:00:00`) : new Date(max.getFullYear() - 7, 0, 1);
  return (
    <View style={styles.wrap}>
      {ask.includes('birthDate') ? (
        <View style={styles.field}>
          <Text style={styles.label}>Date of birth</Text>
          <WhenChip
            kind="date"
            date={shown}
            minimumDate={new Date(1900, 0, 1)}
            maximumDate={max}
            display={birthDate ? birthDateLabel(birthDate) : 'Choose your date of birth'}
            onCommit={onBirthDate}
            testID="details-birth-date"
            label="Date of birth"
          />
          <Text style={styles.hint}>SubLink is for players 16 and over (16 and 17 with a parent or guardian’s approval). Only you see this.</Text>
        </View>
      ) : null}
      {ask.includes('guardian') ? (
        <View style={styles.field}>
          <Text style={styles.label}>Parent or guardian’s email</Text>
          <TextInput
            style={styles.input}
            value={guardianEmail ?? ''}
            onChangeText={onGuardianEmail}
            placeholder="parent@example.com"
            placeholderTextColor={styles.hint.color}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={254}
            accessibilityLabel="Parent or guardian's email"
            testID="details-guardian-email"
          />
          <Text style={styles.hint}>
            You’re under 18, so a parent or guardian approves your account. We’ll email them a link to read and co-sign SubLink’s waiver.
            Use their own email, not yours.
          </Text>
        </View>
      ) : null}
      {ask.includes('gender') ? (
        <View style={styles.field}>
          <Text style={styles.label}>Gender</Text>
          <View style={styles.chips}>
            {GENDER_CHOICES.filter((g) => !(genderRequired && g.id === 'undisclosed')).map((g) => {
              const on = gender === g.id;
              return (
                <TouchableOpacity
                  key={g.id}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => onGender(g.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  testID={`details-gender-${g.id}`}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>{g.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.hint}>Some spots are for women or men (co-ed rules). Nonbinary players can take either.</Text>
        </View>
      ) : null}
    </View>
  );
};

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    wrap: { gap: 14 },
    field: { gap: 6 },
    label: { color: c.text, fontSize: 14, fontWeight: '700' },
    hint: { color: c.textMuted, fontSize: 12.5 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    input: {
      borderWidth: 1,
      borderColor: c.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      color: c.text,
      fontSize: 15,
      backgroundColor: c.surface,
    },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.surface },
    chipOn: { backgroundColor: BRAND_COLORS.lime, borderColor: c.accentDeep },
    chipText: { color: c.text, fontSize: 14, fontWeight: '600' },
    chipTextOn: { color: BRAND_COLORS.navy, fontWeight: '800' },
  });
