import { create } from 'zustand';

/**
 * Where a tapped SubLink notification should take the player (push.go's data): an opening's join
 * screen (a waitlist offer, first dibs) or a team's games (a team-game offer). Discover opens it
 * and clears it.
 */
export type PushTarget =
  | { kind: 'opening'; id: string }
  | { kind: 'team'; teamId: string; gameId?: string }
  // A team looking for players near me (Need Players): the Teams page, that request first.
  | { kind: 'team_opening'; openingId: string };

interface PushTargetState {
  target: PushTarget | null;
  open: (target: PushTarget) => void;
  clear: () => void;
}

export const usePushTargetStore = create<PushTargetState>((set) => ({
  target: null,
  open: (target) => set({ target }),
  clear: () => set({ target: null }),
}));

/** The target in a notification's data, or null for anything else. */
export function targetFromData(data: Record<string, unknown> | null | undefined): PushTarget | null {
  if (!data) return null;
  const str = (k: string) => (typeof data[k] === 'string' && data[k] ? (data[k] as string) : null);
  const kind = str('kind');
  const opening = str('openingId');
  if (kind === 'team_opening' && opening) return { kind: 'team_opening', openingId: opening };
  if (opening) return { kind: 'opening', id: opening };
  const team = str('teamId');
  if (team) return { kind: 'team', teamId: team, gameId: str('gameId') ?? undefined };
  return null;
}
