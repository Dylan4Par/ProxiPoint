import type { ImageSourcePropType } from 'react-native';
import type { SportOpening } from '../../types/sublink';

/**
 * Stock photos for event cards, one per sport (assets/photos, 800 x 600 JPEG, about 100 KB each).
 * An opening's own photo (photo_url, once posts can carry one) wins; sports without a photo
 * (curling, for now) get their icon on a navy panel instead.
 */
const SPORT_PHOTOS: Record<string, ImageSourcePropType> = {
  basketball: require('../../../assets/photos/basketball.jpg'),
  'board-games': require('../../../assets/photos/board-games.jpg'),
  chess: require('../../../assets/photos/chess.jpg'),
  cornhole: require('../../../assets/photos/cornhole.jpg'),
  darts: require('../../../assets/photos/darts.jpg'),
  'disc-golf': require('../../../assets/photos/disc-golf.jpg'),
  dodgeball: require('../../../assets/photos/dodgeball.jpg'),
  'flag-football': require('../../../assets/photos/flag-football.jpg'),
  hockey: require('../../../assets/photos/hockey.jpg'),
  kickball: require('../../../assets/photos/kickball.jpg'),
  pickleball: require('../../../assets/photos/pickleball.jpg'),
  running: require('../../../assets/photos/running.jpg'),
  soccer: require('../../../assets/photos/soccer.jpg'),
  softball: require('../../../assets/photos/softball.jpg'),
  'tabletop-rpg': require('../../../assets/photos/tabletop-rpg.jpg'),
  ultimate: require('../../../assets/photos/ultimate.jpg'),
  volleyball: require('../../../assets/photos/volleyball.jpg'),
};
/** Sand volleyball uses the volleyball photo (it's a beach shot). */
const SAME_PHOTO: Record<string, string> = { 'sand-volleyball': 'volleyball' };

export function openingPhoto(o: Pick<SportOpening, 'sport' | 'photo_url'>): ImageSourcePropType | null {
  if (o.photo_url) return { uri: o.photo_url };
  return SPORT_PHOTOS[o.sport] ?? SPORT_PHOTOS[SAME_PHOTO[o.sport] ?? ''] ?? null;
}
