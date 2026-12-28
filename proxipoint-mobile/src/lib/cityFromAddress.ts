/**
 * Turns an OpenStreetMap address (the server's place search, GET /api/v1/sublink/places) into a
 * city: "80516, Erie, Weld County, Colorado, United States" → Erie, CO. Used when the phone's own
 * geocoder can't find a city or ZIP (the Android emulator and some phones have none).
 */

const STATES: Record<string, string> = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO',
  connecticut: 'CT', delaware: 'DE', 'district of columbia': 'DC', florida: 'FL', georgia: 'GA',
  hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY',
  louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN',
  mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH',
  'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND',
  ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI',
  'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT',
  virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
};

export interface AddressCity {
  name: string;
  region?: string;
}

/** The city (or town) and state in an OpenStreetMap address, or null when it has no town. */
export function cityFromAddress(address: string): AddressCity | null {
  const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  let region: string | undefined;
  const rest: string[] = [];
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (STATES[lower]) {
      region = STATES[lower];
      continue;
    }
    if (/^\d{5}(-\d{4})?$/.test(part)) continue; // ZIP
    if (/^(united states|usa|united states of america)$/i.test(part)) continue;
    if (/\b(county|parish|borough)$/i.test(part)) continue;
    if (/^\d/.test(part)) continue; // a street number or a street address
    rest.push(part);
  }
  // The town is the last name left before the county and state ("Erie" in "Coal Creek Park, Erie").
  const name = rest[rest.length - 1];
  return name ? { name, region } : null;
}
