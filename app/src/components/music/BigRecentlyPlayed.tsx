import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { PrefetchLink } from '@/components/PrefetchLink';
import { PauseIcon, PlayIcon } from '@/components/icons/Transport';
import { shelfHeader, shelfSection } from '@/components/shelf';
import type { ArtistRef, Track } from '@/data/music/types';
import type { QueueSource } from '@/playback/queue/timeline';
import { useHomeSongPaletteActive } from '@/shell/HomeSongBackdrop';
import { albumPageFor, artistPageFor } from '@/shell/nowPlayingLinks';
import { usePlayer } from '@/state/player';
import { Artwork } from './Artwork';
import { ExplicitBadge } from './ExplicitBadge';
import { albumHref, artistHref } from './links';
import { TrackLockup } from './Lockups';
import { playList, playTrack } from './play';
import { PlayingIndicator } from './PlayingIndicator';
import { ShelfArrows, ShelfTitle, trackItem, useShelfScroll } from './ShelfView';
import { TrackMenu } from './TrackMenu';

const ROWS_PER_COLUMN = 4;

function chunkTracks(tracks: Track[], size: number): Track[][] {
  const groups: Track[][] = [];
  for (let i = 0; i < tracks.length; i += size) {
    groups.push(tracks.slice(i, i + size));
  }
  return groups;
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
  const navigate = useNavigate();
  const homePaletteActive = useHomeSongPaletteActive();
  const albumTo = albumHref(track.album?.id ?? null);

  const openAlbum = (e: React.MouseEvent) => {
    e.stopPropagation();
    void albumPageFor(track.videoId, track.album, track.title).then((to) => navigate(to));
  };

  const openArtist = (e: React.MouseEvent, credit: ArtistRef) => {
    e.stopPropagation();
    void artistPageFor(track.videoId, credit).then((to) => navigate(to));
  };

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
      className={`group/hero relative isolate flex h-[168px] w-[320px] shrink-0 cursor-pointer snap-start items-center gap-4 self-start overflow-hidden rounded-[20px] px-4 py-4 text-left transition-[border-color,background-color,box-shadow,transform] duration-200 hover:-translate-y-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-key/60 lg:w-[344px] ${
        homePaletteActive
          ? 'border border-white/14 bg-white/[0.08] shadow-[inset_0_0.5px_0_rgb(255_255_255/0.24),0_12px_32px_rgb(0_0_0/0.24)] [backdrop-filter:saturate(190%)_blur(26px)] hover:border-white/22 hover:bg-white/[0.12] hover:shadow-[inset_0_0.5px_0_rgb(255_255_255/0.3),0_16px_38px_rgb(0_0_0/0.28)]'
          : 'border border-[color-mix(in_srgb,var(--systemPrimary)_10%,transparent)] bg-[color-mix(in_srgb,var(--systemPrimary)_5%,var(--pageBG))] shadow-[inset_0_0.5px_0_rgb(255_255_255/0.14),0_10px_28px_rgb(0_0_0/0.22)] [backdrop-filter:saturate(160%)_blur(20px)] hover:border-[color-mix(in_srgb,var(--systemPrimary)_18%,transparent)] hover:bg-[color-mix(in_srgb,var(--systemPrimary)_7.5%,var(--pageBG))] hover:shadow-[inset_0_0.5px_0_rgb(255_255_255/0.2),0_14px_34px_rgb(0_0_0/0.26)]'
      }`}
    >
      {/* Album cover with hover-only circular Play/Pause button at bottom center. */}
      <div className="relative shrink-0 pb-2.5">
        <div className="relative w-[112px] rounded-[13px] shadow-[0_4px_10px_rgb(0_0_0/0.22)]">
          <Artwork src={track.thumbnail} displayWidth={240} aspect={1} radius="13px" eager />
        </div>
        <button
          type="button"
          aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onPlayOrToggle();
          }}
          className="absolute bottom-[-2px] left-1/2 grid size-9 -translate-x-1/2 scale-90 place-items-center rounded-full border border-white/15 bg-[rgb(12_12_14/0.86)] text-white opacity-0 shadow-[0_6px_16px_rgb(0_0_0/0.4)] [backdrop-filter:blur(10px)] transition-[opacity,transform,background-color] duration-180 group-hover/hero:scale-100 group-hover/hero:opacity-100 hover:scale-105 hover:bg-key-bg focus-visible:scale-100 focus-visible:opacity-100 active:scale-95"
        >
          {isPlaying ? <PauseIcon size={15} /> : <PlayIcon size={15} className="translate-x-[1px]" />}
        </button>
      </div>

      {/* Track title (opens album) & uppercase artist links (open artist) */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 self-center pr-2 pb-3">
        <div className="flex min-w-0 items-start gap-1">
          <h3 className="line-clamp-2 text-[17px] leading-[21px] font-semibold tracking-[-0.01em] text-primary">
            {albumTo ? (
              <PrefetchLink
                to={albumTo}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                className="hover:underline"
              >
                {track.title}
              </PrefetchLink>
            ) : (
              <button
                type="button"
                onClick={openAlbum}
                onKeyDown={(e) => e.stopPropagation()}
                className="cursor-pointer text-left hover:underline"
              >
                {track.title}
              </button>
            )}
          </h3>
          {track.explicit && <ExplicitBadge />}
        </div>
        {track.artists.length > 0 && (
          <p className="truncate text-[12px] leading-[15px] font-medium tracking-[0.06em] uppercase text-secondary">
            {track.artists.map((credit, i) => {
              const artistTo = artistHref(credit.id);
              return (
                <span key={`${credit.name}-${i}`}>
                  {i > 0 && ', '}
                  {artistTo ? (
                    <PrefetchLink
                      to={artistTo}
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="hover:underline"
                    >
                      {credit.name}
                    </PrefetchLink>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => openArtist(e, credit)}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="cursor-pointer uppercase hover:underline"
                    >
                      {credit.name}
                    </button>
                  )}
                </span>
              );
            })}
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

      {/* 3-bar equalizer in the bottom-right corner, in the default foreground color */}
      <div className="pointer-events-none absolute right-3.5 bottom-3 text-primary">
        <PlayingIndicator playing={isCurrent && isPlaying} plate={false} className="size-5" />
      </div>
    </div>
  );
}

function BigRecentScroller({
  heroTrack,
  isHeroCurrent,
  isHeroPlaying,
  onHeroAction,
  columns,
  recent,
  source,
}: {
  heroTrack: Track;
  isHeroCurrent: boolean;
  isHeroPlaying: boolean;
  onHeroAction: () => void;
  columns: Track[][];
  recent: Track[];
  source: QueueSource;
}) {
  const { ref, edges, onScroll, page } = useShelfScroll<HTMLDivElement>();

  return (
    <div className="group/shelf relative">
      <div
        ref={ref}
        onScroll={onScroll}
        className="-my-[15px] flex items-start gap-5 overflow-x-auto overflow-y-hidden overscroll-x-none px-(--shelf-gutter,var(--body-gutter)) py-[15px] scroll-px-(--shelf-gutter,var(--body-gutter)) snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden motion-reduce:scroll-auto"
      >
        <HeroRecentCard
          track={heroTrack}
          isCurrent={isHeroCurrent}
          isPlaying={isHeroPlaying}
          onPlayOrToggle={onHeroAction}
        />

        {columns.map((group, colIndex) => (
          <ul
            key={colIndex}
            className="flex w-[270px] shrink-0 snap-start flex-col lg:w-[290px]"
          >
            {group.map((track) => (
              <li key={track.videoId} className="min-w-0">
                <TrackLockup
                  item={trackItem(track)}
                  onPlay={() => {
                    const fullIdx = recent.findIndex((t) => t.videoId === track.videoId);
                    if (fullIdx >= 0) playList(recent, fullIdx, { source });
                    else playTrack(track, null, source);
                  }}
                />
              </li>
            ))}
          </ul>
        ))}
      </div>

      <ShelfArrows edges={edges} page={page} />
    </div>
  );
}

/**
 * Big Mode "Recently Played" shelf:
 * Same horizontal scrolling shelf and arrows as every other shelf, with the
 * currently playing (or most recent) song rendered as a 3-row hero card that
 * scrolls alongside the normal 4-row TrackLockup columns.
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
      <ShelfTitle title={title} to={to} className={shelfHeader} />
      <BigRecentScroller
        key={columns.length}
        heroTrack={heroTrack}
        isHeroCurrent={isHeroCurrent}
        isHeroPlaying={isHeroPlaying}
        onHeroAction={onHeroAction}
        columns={columns}
        recent={recent}
        source={source}
      />
    </section>
  );
}
