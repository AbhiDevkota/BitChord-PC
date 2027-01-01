import { useLocation } from 'react-router';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { MeshBackdrop } from './MeshBackdrop';

function isHomePath(pathname: string): boolean {
  return pathname === '/' || pathname === '/home';
}

/** True when the experimental Home per-song backdrop should replace the page background. */
export function useHomeSongPaletteActive(): boolean {
  const enabled = useUi((s) => s.homeSongColorPalette);
  const { pathname } = useLocation();
  const hasTrack = usePlayer((s) => Boolean(s.nowPlaying));
  return enabled && isHomePath(pathname) && hasTrack;
}

/** Renders the full-screen `simple` WebGL colour mesh behind Home using the active song's cover. */
export function HomeSongBackdrop() {
  const enabled = useUi((s) => s.homeSongColorPalette);
  const active = useHomeSongPaletteActive();
  const artworkUrl = usePlayer((s) => s.nowPlaying?.artworkUrl ?? null);
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const fullScreenOpen = useUi((s) => s.fullScreenPhase !== 'closed');

  // Keep the WebGL host mounted while the setting & track exist so switching away
  // and back to Home never pays canvas detach/reattach/resize cost.
  if (!enabled || !artworkUrl) return null;

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-0 transition-opacity duration-200 ${
        active ? 'opacity-100' : 'opacity-0'
      }`}
      aria-hidden="true"
    >
      <MeshBackdrop
        layerId="home"
        variant="simple"
        artworkUrl={artworkUrl}
        playing={playing}
        paused={!active || fullScreenOpen}
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[#121212]"
      />
    </div>
  );
}
