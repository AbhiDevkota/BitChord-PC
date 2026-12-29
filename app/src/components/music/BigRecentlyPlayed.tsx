import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { PrefetchLink } from '@/components/PrefetchLink';
import { PauseIcon, PlayIcon } from '@/components/icons/Transport';
import { shelfHeader, shelfSection } from '@/components/shelf';
import type { Track } from '@/data/music/types';
import type { QueueSource } from '@/playback/queue/timeline';
import { usePlayer } from '@/state/player';
import { Artwork } from './Artwork';
import { ExplicitBadge } from './ExplicitBadge';
import { artistHref } from './links';
import { isTrackRowCurrent } from './nowPlayingMatch';
import { playList, playTrack } from './play';
import { PlayingIndicator } from './PlayingIndicator';
import { ShelfTitle, useShelfScroll } from './ShelfView';
import { TrackMenu } from './TrackMenu';

const ROWS_PER_COLUMN = 4;

/** Floating circular glass scroll chevron, inspired by the Big Mode reference. */
const bigArrow =
  'absolute top-1/2 z-4 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-[color-mix(in_srgb,var(--systemPrimary)_14%,transparent)] bg-[color-mix(in_srgb,var(--pageBG)_72%,transparent)] text-primary shadow-[0_6px_20px_rgb(0_0_0/0.35)] [backdrop-filter:saturate(180%)_blur(14px)] transition-[opacity,transform,background-color] duration-150 hover:scale-105 hover:bg-[color-mix(in_srgb,var(--pageBG)_88%,transparent)] disabled:pointer-events-none disabled:opacity-0';

function artistLine(track: Track): string {
  return track.artists.map((a) => a.name).join(', ');
}

function chunkTracks(tracks: Track[], size: number): Track[][] {
  const groups: Track[][] = [];
  for (let i = 0; i < tracks.length; i += size) {
    groups.push(tracks.slice(i, i + size));
  }
  return groups;
}

/** Artist links for a track row, matching Lockups.tsx's Byline behavior. */
function TrackArtists({ track }: { track: Track }) {
  if (!track.artists.some((a) => a.id)) return <>{artistLine(track)}</>;
  return (
    <>
      {track.artists.map((artist, i) => {
        const href = artistHref(artist.id);
        return (
          <span key={`${artist.name}-${i}`}>
            {i > 0 && ', '}
            {href ? (
              <PrefetchLink to={href} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                {artist.name}
              </PrefetchLink>
            ) : (
              artist.name
            )}
          </span>
        );
      })}
    </>
  );
}

/** Big Mode hero card on the left: current playing song, or most recent track. */
function HeroRecentCard({
  track,
  isCurrent,
  isPlaying,
  onPlayOrToggle,
}: {
  track: Track;
  isCurrent: boolean;
  isPlaying: boolean;
  onPlayOrToggle: () => void;
}) {
  const artist = artistLine(track);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
      onClick={onPlayOrToggle}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPlayOrToggle();
        }
      }}
      className="group/hero relative isolate flex h-[165px] w-full shrink-0 cursor-pointer items-center gap-4 self-start overflow-hidden rounded-[18px] border border-[color-mix(in_srgb,var(--systemPrimary)_10%,transparent)] bg-[color-mix(in_srgb,var(--systemPrimary)_5%,var(--pageBG))] px-4 py-4 text-left shadow-[0_10px_28px_rgb(0_0_0/0.22)] [backdrop-filter:saturate(150%)_blur(18px)] transition-[border-color,transform] duration-200 hover:border-[color-mix(in_srgb,var(--systemPrimary)_18%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-key/60 sm:w-[300px] lg:w-[316px]"
    >
      {/* Album cover with overlapping circular Play/Pause button at bottom center. */}
      <div className="relative shrink-0 pb-2.5">
        <div className="relative w-[96px] rounded-[12px] shadow-[0_10px_24px_rgb(0_0_0/0.45)]">
          <Artwork src={track.thumbnail} displayWidth={200} aspect={1} radius="12px" eager />
        </div>
        <button
          type="button"
          aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onPlayOrToggle();
          }}
          className="absolute bottom-[-2px] left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-white/15 bg-[rgb(12_12_14/0.86)] text-white opacity-0 shadow-[0_6px_16px_rgb(0_0_0/0.55)] [backdrop-filter:blur(10px)] transition-[opacity,transform,background-color] duration-150 group-hover/hero:opacity-100 hover:scale-105 hover:bg-key-bg focus-visible:opacity-100 active:scale-95"
        >
          {isPlaying ? <PauseIcon size={14} /> : <PlayIcon size={14} className="translate-x-[1px]" />}
        </button>
      </div>

      {/* Track title & uppercase artist */}
      <div className="flex min-w-0 flex-1 flex-col gap-1 self-center pr-2 pb-3">
        <div className="flex min-w-0 items-start gap-1">
          <h3 className="line-clamp-2 text-[15px] leading-[19px] font-semibold tracking-[-0.01em] text-primary">
            {track.title}
          </h3>
          {track.explicit && <ExplicitBadge />}
        </div>
        {artist && (
          <p className="truncate text-[11px] leading-[14px] font-medium tracking-[0.06em] uppercase text-secondary">
            {artist}
          </p>
        )}
      </div>

      {/* Hover context menu in top-right */}
      <div
        className="absolute top-2.5 right-2.5 z-2"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <TrackMenu
          track={track}
          className="grid size-7 place-items-center rounded-full text-secondary opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-quinary hover:text-primary group-hover/hero:opacity-100 focus-visible:opacity-100 data-open:opacity-100"
        />
      </div>

      {/* Signature 3-bar equalizer in the bottom-right corner */}
      <div className="pointer-events-none absolute right-3.5 bottom-3 text-primary">
        <PlayingIndicator playing={isCurrent && isPlaying} plate={false} className="size-5" />
      </div>
    </div>
  );
}

/** One compact row inside a 4-track glass column. */
function BigRecentRow({
  track,
  onPlay,
}: {
  track: Track;
  onPlay: () => void;
}) {
  const current = usePlayer((s) =>
    isTrackRowCurrent(s.nowPlaying, s.nowPlaying ? (s.queue[s.index]?.source ?? null) : null, {
      videoId: track.videoId,
      title: track.title,
      artists: track.artists,
      durationSec: track.durationSec,
    }),
  );
  const playing = usePlayer((s) => current && (s.status === 'playing' || s.status === 'buffering'));
  const togglePlay = usePlayer((s) => s.togglePlay);
  const handleAction = () => (current ? togglePlay() : onPlay());

  return (
    <div
      className={`group/row flex h-[55px] items-center gap-3 rounded-[9px] px-1.5 transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--systemPrimary)_6%,transparent)] ${
        current ? 'bg-[color-mix(in_srgb,var(--systemPrimary)_5%,transparent)]' : ''
      }`}
    >
      <button
        type="button"
        aria-label={playing ? `Pause ${track.title}` : `Play ${track.title}`}
        onClick={handleAction}
        className="group/art relative size-10 shrink-0 rounded-[6px]"
      >
        <Artwork src={track.thumbnail} displayWidth={80} aspect={1} radius="6px" />
        {current && (
          <PlayingIndicator
            playing={playing}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 group-hover/row:invisible"
          />
        )}
        <span
          aria-hidden="true"
          className="absolute inset-0 grid place-items-center rounded-[inherit] bg-lockup-hover text-white opacity-0 transition-opacity duration-100 ease-in group-hover/row:opacity-100 group-focus-visible/art:opacity-100"
        >
          {playing ? <PauseIcon size={15} /> : <PlayIcon size={15} />}
        </span>
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex min-w-0 items-center">
          <button
            type="button"
            onClick={handleAction}
            className={`min-w-0 truncate text-left text-[13.5px] leading-[17px] font-medium ${
              current ? 'text-key' : 'text-primary'
            }`}
          >
            {track.title}
          </button>
          {track.explicit && <ExplicitBadge />}
        </div>
        <div className="truncate text-[12px] leading-[15px] text-secondary">
          <TrackArtists track={track} />
        </div>
      </div>

      <TrackMenu
        track={track}
        className="grid size-7 shrink-0 place-items-center rounded-full text-secondary opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-quinary hover:text-primary group-hover/row:opacity-100 focus-visible:opacity-100 data-open:opacity-100"
      />
    </div>
  );
}

function BigRecentColumns({
  columns,
  recent,
  source,
}: {
  columns: Track[][];
  recent: Track[];
  source: QueueSource;
}) {
  const { ref, edges, onScroll, page } = useShelfScroll<HTMLDivElement>();

  return (
    <div className="group/shelf relative min-w-0 flex-1">
      <div
        ref={ref}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto overflow-y-hidden overscroll-x-none scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden motion-reduce:scroll-auto"
      >
        {columns.map((group, colIndex) => (
          <div
            key={colIndex}
            className="flex w-[260px] shrink-0 snap-start flex-col justify-start sm:w-[270px]"
          >
            {group.map((track) => (
              <BigRecentRow
                key={track.videoId}
                track={track}
                onPlay={() => {
                  const fullIdx = recent.findIndex((t) => t.videoId === track.videoId);
                  if (fullIdx >= 0) playList(recent, fullIdx, { source });
                  else playTrack(track, null, source);
                }}
              />
            ))}
          </div>
        ))}
      </div>

      <button
        type="button"
        aria-label="Previous Page"
        disabled={edges.start}
        onClick={() => page(-1)}
        className={`${bigArrow} left-2 opacity-0 group-hover/shelf:enabled:opacity-100`}
      >
        <ChevronLeft size={19} strokeWidth={2.4} />
      </button>
      <button
        type="button"
        aria-label="Next Page"
        disabled={edges.end}
        onClick={() => page(1)}
        className={`${bigArrow} right-2 opacity-85 group-hover/shelf:enabled:opacity-100`}
      >
        <ChevronRight size={19} strokeWidth={2.4} />
      </button>
    </div>
  );
}

/**
 * Big Mode "Recently Played" showcase:
 * - Left: featured glass card with the currently playing (or most recent) song,
 *   artwork-tinted ambient glow, overlapping Play/Pause button, and equalizer.
 * - Right: horizontally scrollable 4-row rounded glass track columns.
 */
export function BigRecentlyPlayed({
  title,
  to,
  recent,
  source,
}: {
  title: string;
  to?: string | null;
  recent: Track[];
  source: QueueSource;
}) {
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const status = usePlayer((s) => s.status);
  const activeEntryTrack = usePlayer((s) => (s.index >= 0 ? s.queue[s.index]?.track ?? null : null));
  const togglePlay = usePlayer((s) => s.togglePlay);

  const heroTrack: Track | null = useMemo(() => {
    if (nowPlaying) {
      if (activeEntryTrack) {
        return {
          ...activeEntryTrack,
          videoId: nowPlaying.videoId,
          title: nowPlaying.title,
          thumbnail: nowPlaying.artworkUrl ?? activeEntryTrack.thumbnail,
          durationSec: nowPlaying.durationSec || activeEntryTrack.durationSec,
        };
      }
      return {
        videoId: nowPlaying.videoId,
        title: nowPlaying.title,
        artists: nowPlaying.artist ? [{ id: null, name: nowPlaying.artist }] : [],
        album: null,
        durationSec: nowPlaying.durationSec || null,
        explicit: false,
        thumbnail: nowPlaying.artworkUrl,
        index: null,
        plays: null,
      };
    }
    return recent[0] ?? null;
  }, [nowPlaying, activeEntryTrack, recent]);

  const isHeroCurrent = Boolean(
    heroTrack && nowPlaying && (nowPlaying.videoId === heroTrack.videoId || nowPlaying.aliasVideoIds?.includes(heroTrack.videoId)),
  );
  const isHeroPlaying = isHeroCurrent && (status === 'playing' || status === 'buffering');

  // Keep the featured track out of the adjacent columns so it isn't shown twice side by side.
  const listTracks = useMemo(() => {
    if (!heroTrack) return recent;
    return recent.filter((t) => {
      if (t.videoId === heroTrack.videoId) return false;
      if (isHeroCurrent && nowPlaying?.aliasVideoIds?.includes(t.videoId)) return false;
      return true;
    });
  }, [recent, heroTrack, isHeroCurrent, nowPlaying]);

  const columns = useMemo(() => chunkTracks(listTracks, ROWS_PER_COLUMN), [listTracks]);

  if (!heroTrack) return null;

  const onHeroAction = () => {
    if (isHeroCurrent) {
      togglePlay();
      return;
    }
    const idx = recent.findIndex((t) => t.videoId === heroTrack.videoId);
    if (idx >= 0) playList(recent, idx, { source });
    else playTrack(heroTrack, null, source);
  };

  return (
    <section className={shelfSection} aria-label={title}>
      <ShelfTitle title={title} to={to} className={`${shelfHeader} mb-4`} />

      <div className="flex flex-col gap-4 px-(--shelf-gutter,var(--body-gutter)) sm:flex-row sm:items-start sm:gap-5">
        <HeroRecentCard
          track={heroTrack}
          isCurrent={isHeroCurrent}
          isPlaying={isHeroPlaying}
          onPlayOrToggle={onHeroAction}
        />

        {columns.length > 0 && <BigRecentColumns key={columns.length} columns={columns} recent={recent} source={source} />}
      </div>
    </section>
  );
}
