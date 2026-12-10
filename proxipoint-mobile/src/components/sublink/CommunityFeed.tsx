import React, { useMemo, useState } from 'react';
import { Animated, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { ArrowRight, Clock, MapPin, MessageCircle, Plus, SmilePlus, Users } from 'lucide-react-native';
import { OpeningJoinSheet } from './OpeningJoinSheet';
import { SportBall } from './SportBall';
import { openingPhoto } from './sportPhotos';
import { useOpeningsView } from './useOpeningsView';
import { CategoryBadge } from '../discovery/CategoryBadge';
import { timeAgo } from '../../lib/activity';
import { BRAND_COLORS } from '../../lib/brand';
import { reactToPost, type Channel, type ChannelPost } from '../../lib/channels';
import {
  FEED_FILTERS,
  communityMatches,
  communitySport,
  filterCounts,
  inFilter,
  linkedOpening,
  liveCommunities,
  matchesSearch,
  postBadge,
  type FeedFilter,
  type PostTone,
} from '../../lib/communityFeed';
import { QUICK_REACTIONS, topEmojis } from '../../lib/postReactions';
import { pinTimeLeft } from '../../lib/postRanking';
import { distanceMeters, spotsLine, submitLabel, timeChip } from '../../lib/sublinkOpenings';
import { formatDistanceIn, useUnits } from '../../lib/units';
import { useThemedStyles, type ThemeColors } from '../../theme/ThemeContext';
import type { SportOpening } from '../../types/sublink';

interface Props {
  channels: Channel[];
  /** Posts you can see (blocked and reported ones already left out). */
  posts: ChannelPost[];
  commentCounts: Record<string, number>;
  /** From the header's search box: filters the communities and the posts. */
  query: string;
  myLocation: { latitude: number; longitude: number };
  onOpenChannel: (id: string) => void;
  onOpenPost: (id: string) => void;
  onShowOnMap: (post: ChannelPost) => void;
  onCreateCommunity: () => void;
  onFindCommunities: () => void;
  onRefresh: () => Promise<void>;
  /** The collapsing header's room at the top, and its scroll tracking. */
  collapse?: { paddingTop: number; onScroll: (...args: unknown[]) => void };
}

/**
 * SubLink's Community feed:
 *   - a row of your communities (round icons, LIVE when something's going on), with Create first
 *   - filter pills: All Posts · Subs Needed (n) · Happening Now · Tournaments · Casual & Social
 *   - posts from the communities you joined, newest first, as cards: community and poster, a
 *     badge (SUB NEEDED TONIGHT, HAPPENING NOW, …), the words and photo, place / time / people
 *     chips, reactions and comments, and a button: Claim Sub Spot / Join Team / Join Run opens the
 *     join screen for the linked opening; a live post shows where it is on the map.
 */
export const CommunityFeed: React.FC<Props> = ({
  channels,
  posts,
  commentCounts,
  query,
  myLocation,
  onOpenChannel,
  onOpenPost,
  onShowOnMap,
  onCreateCommunity,
  onFindCommunities,
  onRefresh,
  collapse,
}) => {
  const styles = useThemedStyles(makeStyles);
  const units = useUnits();
  const { openings, now, claiming, saved, toggleSave, onShare, joining, openJoin, closeJoin, join } = useOpeningsView(myLocation);
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  const byOpening = useMemo(() => new Map<string, SportOpening>(openings.map((o: SportOpening) => [o.id, o])), [openings]);
  const joined = channels.filter((ch) => ch.joined);
  const joinedIds = new Set(joined.map((ch) => ch.id));
  const byId = new Map(channels.map((ch) => [ch.id, ch]));
  const mine = posts
    .filter((p) => joinedIds.has(p.channelId) && matchesSearch(p, byId.get(p.channelId) ?? null, query))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const counts = filterCounts(mine, byOpening, now);
  const shown = mine.filter((p) => inFilter(p, filter, byOpening, now));
  const live = liveCommunities(posts, now);
  const row = joined.filter((ch) => communityMatches(ch, query));

  const refresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <>
      <Animated.ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, collapse && { paddingTop: collapse.paddingTop }]}
        onScroll={collapse?.onScroll as never}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} progressViewOffset={collapse?.paddingTop ?? 0} />
        }
        testID="channels-feed"
      >
        {/* Your communities */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          <TouchableOpacity style={styles.item} onPress={onCreateCommunity} accessibilityRole="button" testID="channels-create">
            <View style={[styles.ring, styles.createRing]}>
              <Plus size={26} color={styles.accent.color} strokeWidth={2.4} />
            </View>
            <Text style={styles.itemName} numberOfLines={2}>
              Create Community
            </Text>
          </TouchableOpacity>
          <View style={styles.divider} />
          {row.map((ch) => {
            const sport = communitySport(ch);
            const isLive = live.has(ch.id);
            return (
              <TouchableOpacity
                key={ch.id}
                style={styles.item}
                onPress={() => onOpenChannel(ch.id)}
                accessibilityRole="button"
                accessibilityLabel={`${ch.name}${isLive ? ', live now' : ''}`}
              >
                <View style={[styles.ring, isLive && styles.ringLive]}>
                  <View style={styles.avatar}>
                    {sport ? (
                      <SportBall sport={sport} size={36} cut={styles.avatar.backgroundColor as string} />
                    ) : (
                      <CategoryBadge tag={ch.tags[0]} title={ch.name} size={40} />
                    )}
                  </View>
                  {isLive ? (
                    <>
                      <View style={styles.liveDot} />
                      <View style={styles.livePill}>
                        <View style={styles.livePillDot} />
                        <Text style={styles.livePillText}>LIVE</Text>
                      </View>
                    </>
                  ) : null}
                </View>
                <Text style={styles.itemName} numberOfLines={2}>
                  {ch.name}
                </Text>
                <Text style={styles.itemHandle} numberOfLines={1}>
                  {ch.handle}
                </Text>
              </TouchableOpacity>
            );
          })}
          {row.length === 0 ? (
            <TouchableOpacity style={styles.item} onPress={onFindCommunities} accessibilityRole="button">
              <View style={[styles.ring, styles.createRing]}>
                <Users size={24} color={styles.accent.color} />
              </View>
              <Text style={styles.itemName} numberOfLines={2}>
                Find Communities
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>

        {/* Filter pills */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FEED_FILTERS.map((f) => {
            const on = filter === f.id;
            const n = counts[f.id];
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.filter, f.id === 'subs' && styles.filterSubs, f.id === 'live' && styles.filterLive, on && styles.filterOn]}
                onPress={() => setFilter(f.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                {f.id === 'live' ? <View style={[styles.greenDot, on && styles.greenDotOn]} /> : null}
                <Text
                  style={[
                    styles.filterText,
                    f.id === 'subs' && styles.filterTextSubs,
                    f.id === 'live' && styles.filterTextLive,
                    on && styles.filterTextOn,
                  ]}
                >
                  {f.id === 'subs' ? `${f.label} (${n})` : f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {joined.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Join a community</Text>
            <Text style={styles.emptyBody}>Communities are your leagues, clubs and regulars. Their posts, sub calls and live games show up here.</Text>
            <TouchableOpacity style={styles.cta} onPress={onFindCommunities} accessibilityRole="button">
              <Text style={styles.ctaText}>Find communities</Text>
            </TouchableOpacity>
          </View>
        ) : shown.length === 0 ? (
          <Text style={styles.emptyBody}>
            {query ? `Nothing matches "${query}".` : filter === 'all' ? 'No posts yet in your communities.' : 'Nothing here right now.'}
          </Text>
        ) : (
          shown.map((p) => {
            const ch = byId.get(p.channelId) ?? null;
            const o = linkedOpening(p, byOpening, now);
            return (
              <PostCard
                key={p.id}
                post={p}
                channel={ch}
                opening={o}
                badge={postBadge(p, byOpening, now)}
                now={now}
                comments={commentCounts[p.id] ?? 0}
                distance={(spot) => formatDistanceIn(distanceMeters(myLocation, spot), units)}
                onOpenChannel={() => onOpenChannel(p.channelId)}
                onOpen={() => onOpenPost(p.id)}
                onAction={o ? () => openJoin(o) : p.place ? () => onShowOnMap(p) : undefined}
              />
            );
          })
        )}
      </Animated.ScrollView>

      {joining ? (
        <OpeningJoinSheet
          key={joining.id}
          opening={joining}
          now={now}
          claiming={!!claiming[joining.id]}
          saved={!!saved[joining.id]}
          onToggleSave={() => toggleSave(joining.id)}
          onShare={() => onShare(joining)}
          onJoin={(waiverVersion) => join(joining, waiverVersion)}
          onClose={closeJoin}
        />
      ) : null}
    </>
  );
};

const BADGE_COLORS: Record<PostTone, { fg: string; bg: string; border: string }> = {
  sub: { fg: '#F97316', bg: 'rgba(249, 115, 22, 0.12)', border: 'rgba(249, 115, 22, 0.55)' },
  roster: { fg: '#A4FB14', bg: 'rgba(1, 21, 48, 0.9)', border: '#011530' },
  pickup: { fg: '#4D7C0F', bg: 'rgba(164, 251, 20, 0.18)', border: 'rgba(77, 124, 15, 0.5)' },
  live: { fg: '#16A34A', bg: 'rgba(34, 197, 94, 0.12)', border: 'rgba(34, 197, 94, 0.55)' },
  tournament: { fg: '#7C3AED', bg: 'rgba(124, 58, 237, 0.1)', border: 'rgba(124, 58, 237, 0.45)' },
};

const PostCard: React.FC<{
  post: ChannelPost;
  channel: Channel | null;
  opening: SportOpening | null;
  badge: { tone: PostTone; label: string } | null;
  now: number;
  comments: number;
  distance: (spot: { latitude: number; longitude: number }) => string | null;
  onOpenChannel: () => void;
  onOpen: () => void;
  onAction?: () => void;
}> = ({ post, channel, opening: o, badge, now, comments, distance, onOpenChannel, onOpen, onAction }) => {
  const styles = useThemedStyles(makeStyles);
  const narrow = useWindowDimensions().width < 400;
  const [picking, setPicking] = useState(false);
  const sport = channel ? communitySport(channel) : null;
  const photo = post.photos?.[0] ? { uri: post.photos[0] } : o ? openingPhoto(o) : null;
  const place = o ? { label: o.facility.name, spot: o.facility } : post.place ? { label: post.place.label, spot: post.place } : null;
  const away = place ? distance(place.spot) : null;
  const time = o ? timeChip(o, now) : null;
  const left = o ? null : pinTimeLeft(post, now);
  const people = o ? spotsLine(o) : post.confirmations ? `${post.confirmations} here` : null;
  const emojis = topEmojis(post.reactions, 3);
  const action = o
    ? o.claimed_by_me
      ? "You're in"
      : o.opening_type === 'sub' || o.opening_type === 'urgent_sub'
        ? 'Claim Sub Spot'
        : submitLabel(o)
    : post.place && badge?.tone === 'live'
      ? 'Show on map'
      : null;
  const highlight = badge?.tone === 'sub' || badge?.tone === 'live';
  const colors = badge ? BADGE_COLORS[badge.tone] : null;

  return (
    <TouchableOpacity style={[styles.card, highlight && styles.cardHot]} activeOpacity={0.92} onPress={onOpen} accessibilityRole="button" testID={`post-${post.id}`}>
      <View style={styles.head}>
        <TouchableOpacity onPress={onOpenChannel} accessibilityRole="button" accessibilityLabel={channel ? `Open ${channel.name}` : 'Open community'} style={styles.headAvatar}>
          {sport ? <SportBall sport={sport} size={28} cut={styles.headAvatar.backgroundColor as string} /> : <CategoryBadge tag={channel?.tags[0]} title={channel?.name} size={32} />}
        </TouchableOpacity>
        <View style={styles.headText}>
          <Text style={styles.handle} numberOfLines={1}>
            {channel?.handle ?? 'Community'}
          </Text>
          <Text style={styles.by} numberOfLines={1}>{`${post.author} · ${timeAgo(post.createdAt, now) === 'now' ? 'just now' : `${timeAgo(post.createdAt, now)} ago`}`}</Text>
        </View>
        {badge && colors ? (
          <View style={[styles.badge, { backgroundColor: colors.bg, borderColor: colors.border }]}>
            <Text style={[styles.badgeText, { color: colors.fg }]} numberOfLines={1}>
              {badge.label}
            </Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.body}>{post.body}</Text>
      {photo ? <Image source={photo} style={styles.photo} resizeMode="cover" accessibilityIgnoresInvertColors /> : null}

      {place || time || left || people ? (
        <View style={styles.chips}>
          {place ? (
            <View style={[styles.chip, styles.placeChip]}>
              <MapPin size={14} color={styles.violet.color} strokeWidth={2.4} />
              <Text style={[styles.chipText, styles.placeText]} numberOfLines={1}>
                {away ? `${place.label} · ${away} away` : place.label}
              </Text>
            </View>
          ) : null}
          {time || left ? (
            <View style={styles.chip}>
              <Clock size={14} color={time?.soon ? BRAND_COLORS.urgent : styles.muted.color} strokeWidth={2.4} />
              <Text style={[styles.chipText, time?.soon && { color: BRAND_COLORS.urgent }]}>{time ? `${time.top} · ${time.bottom}` : left}</Text>
            </View>
          ) : null}
          {people ? (
            <View style={styles.chip}>
              <Users size={14} color={styles.muted.color} strokeWidth={2.4} />
              <Text style={styles.chipText}>{people}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.foot}>
        {/* Reactions (tap to add yours), or just the add button before anyone has reacted. */}
        {post.upvotes > 0 ? (
          <TouchableOpacity style={styles.pill} onPress={() => setPicking(!picking)} accessibilityRole="button" accessibilityLabel={`${post.upvotes} reactions. React`}>
            <Text style={styles.emojis} numberOfLines={1}>
              {emojis.slice(0, narrow ? 2 : 3).join('')}
            </Text>
            <Text style={styles.pillText}>{post.upvotes}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.round} onPress={() => setPicking(!picking)} accessibilityRole="button" accessibilityLabel="React">
            <SmilePlus size={18} color={styles.muted.color} strokeWidth={2.2} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.pill}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={comments === 1 ? '1 comment' : `${comments} comments`}
        >
          <MessageCircle size={15} color={styles.muted.color} strokeWidth={2.3} />
          <Text style={styles.pillText}>{narrow ? comments : comments === 1 ? '1 comment' : `${comments} comments`}</Text>
        </TouchableOpacity>
        {action && onAction ? (
          <TouchableOpacity style={[styles.action, o?.claimed_by_me && styles.actionDone]} onPress={onAction} accessibilityRole="button">
            <Text style={[styles.actionText, o?.claimed_by_me && styles.actionDoneText]} numberOfLines={1}>
              {action}
            </Text>
            {!o?.claimed_by_me ? <ArrowRight size={15} color={BRAND_COLORS.navy} strokeWidth={2.6} /> : null}
          </TouchableOpacity>
        ) : null}
      </View>

      {picking ? (
        <View style={styles.picker}>
          {QUICK_REACTIONS.map((e) => (
            <TouchableOpacity
              key={e}
              style={[styles.pick, post.myReaction === e && styles.pickOn]}
              onPress={() => {
                reactToPost(post.id, e);
                setPicking(false);
              }}
              accessibilityRole="button"
              accessibilityLabel={`React ${e}`}
            >
              <Text style={styles.pickText}>{e}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

const RING = 66;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    accent: { color: c.accent },
    muted: { color: c.textMuted },
    violet: { color: c.violet },
    scroll: { flex: 1 },
    content: { paddingBottom: 120 },

    row: { paddingHorizontal: 12, paddingTop: 6, gap: 4, alignItems: 'flex-start' },
    item: { width: 84, alignItems: 'center' },
    ring: {
      width: RING,
      height: RING,
      borderRadius: RING / 2,
      borderWidth: 2.5,
      borderColor: c.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ringLive: { borderColor: '#22C55E' },
    createRing: { borderStyle: 'dashed', borderColor: c.accent },
    avatar: { width: RING - 10, height: RING - 10, borderRadius: (RING - 10) / 2, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    liveDot: { position: 'absolute', top: 2, right: 2, width: 13, height: 13, borderRadius: 7, backgroundColor: '#22C55E', borderWidth: 2, borderColor: c.base },
    livePill: {
      position: 'absolute',
      bottom: -7,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 6,
      height: 16,
      borderRadius: 8,
      backgroundColor: BRAND_COLORS.navy,
    },
    livePillDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#22C55E' },
    livePillText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
    divider: { width: 1, alignSelf: 'stretch', marginVertical: 8, backgroundColor: c.border, marginHorizontal: 2 },
    itemName: { marginTop: 9, color: c.text, fontSize: 12.5, fontWeight: '800', textAlign: 'center', lineHeight: 16 },
    itemHandle: { color: c.textMuted, fontSize: 11, textAlign: 'center' },

    filters: { paddingHorizontal: 16, paddingVertical: 14, gap: 8 },
    filter: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 999, borderWidth: 1, borderColor: c.borderStrong },
    filterSubs: { borderColor: 'rgba(249, 115, 22, 0.55)', backgroundColor: 'rgba(249, 115, 22, 0.1)' },
    filterLive: { borderColor: 'rgba(34, 197, 94, 0.55)', backgroundColor: 'rgba(34, 197, 94, 0.1)' },
    filterOn: { backgroundColor: BRAND_COLORS.lime, borderColor: BRAND_COLORS.lime },
    filterText: { color: c.textBody, fontSize: 14, fontWeight: '700' },
    filterTextSubs: { color: BRAND_COLORS.urgent },
    filterTextLive: { color: '#16A34A' },
    filterTextOn: { color: BRAND_COLORS.navy, fontWeight: '900' },
    greenDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22C55E' },
    greenDotOn: { backgroundColor: BRAND_COLORS.navy },

    card: { marginHorizontal: 12, marginBottom: 14, padding: 14, borderRadius: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border },
    cardHot: { borderColor: c.accent, borderWidth: 1.5 },
    head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceDim, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    headText: { flex: 1, minWidth: 0 },
    handle: { color: c.text, fontSize: 16, fontWeight: '900' },
    by: { marginTop: 1, color: c.textMuted, fontSize: 13 },
    badge: { maxWidth: '46%', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7, borderWidth: 1 },
    badgeText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.4 },
    body: { marginTop: 10, color: c.text, fontSize: 15, lineHeight: 21 },
    photo: { marginTop: 12, width: '100%', height: 180, borderRadius: 14, backgroundColor: c.surfaceDim },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%', paddingHorizontal: 10, height: 30, borderRadius: 999, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceDim },
    placeChip: { borderColor: 'rgba(167, 139, 250, 0.5)', backgroundColor: 'rgba(167, 139, 250, 0.1)' },
    chipText: { flexShrink: 1, color: c.textBody, fontSize: 13, fontWeight: '700' },
    placeText: { color: c.violet },
    foot: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
    pill: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, height: 34, borderRadius: 999, borderWidth: 1, borderColor: c.border },
    emojis: { fontSize: 14 },
    pillText: { color: c.textBody, fontSize: 13, fontWeight: '700' },
    round: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
    action: {
      marginLeft: 'auto',
      flexShrink: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      height: 36,
      borderRadius: 999,
      backgroundColor: BRAND_COLORS.lime,
    },
    actionDone: { backgroundColor: c.accentFill },
    actionText: { flexShrink: 1, color: BRAND_COLORS.navy, fontSize: 14, fontWeight: '900' },
    actionDoneText: { color: c.accent },
    picker: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, padding: 6, borderRadius: 999, backgroundColor: c.surfaceDim },
    pick: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
    pickOn: { backgroundColor: c.accentFill },
    pickText: { fontSize: 22 },

    empty: { marginHorizontal: 16, marginTop: 8, padding: 18, borderRadius: 18, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, gap: 8 },
    emptyTitle: { color: c.text, fontSize: 18, fontWeight: '900' },
    emptyBody: { marginHorizontal: 16, color: c.textMuted, fontSize: 14, lineHeight: 20 },
    cta: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 16, height: 40, borderRadius: 999, backgroundColor: BRAND_COLORS.lime, justifyContent: 'center' },
    ctaText: { color: BRAND_COLORS.navy, fontSize: 14, fontWeight: '900' },
  });
