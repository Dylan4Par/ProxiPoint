/**
 * Where a game is played, guessed from a listing's own words (title, venue, court, division,
 * tags), to pick the matching stock photo. Listings don't say indoor or outdoor outright, so this
 * looks for plain signs: "indoor", a gym, a rec center or fieldhouse, a dome; "grass" for grass
 * volleyball. Nothing found: 'default' (the sport's usual photo).
 */
export type PhotoSetting = 'indoor' | 'grass' | 'default';

const GRASS = /\bgrass\b/i;
const OUTDOOR = /\b(outdoor|outdoors|beach|sand)\b/i;
const INDOOR =
  /\b(indoor|indoors|gym|gymnasium|fieldhouse|field house|rec(reation)? cent(er|re)|community cent(er|re)|sports? cent(er|re)|dome|arena|futsal|ymca|hardwood)\b/i;

export function photoSetting(...texts: Array<string | null | undefined | string[]>): PhotoSetting {
  const text = texts
    .flat()
    .filter((t): t is string => typeof t === 'string' && t.length > 0)
    .join(' · ');
  if (GRASS.test(text)) return 'grass';
  // "Indoor" said outright wins; otherwise an outdoor word (outdoor, beach, sand) beats a venue name
  // like "… Recreation Center" whose fields are outside.
  if (/\bindoors?\b/i.test(text)) return 'indoor';
  if (OUTDOOR.test(text)) return 'default';
  return INDOOR.test(text) ? 'indoor' : 'default';
}
