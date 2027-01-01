import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { PrefetchLink } from '@/components/PrefetchLink';
import { PauseIcon, PlayIcon } from '@/components/icons/Transport';
import { shelfHeader, shelfSection } from '@/components/shelf';
import type { ArtistRef, Track } from '@/data/music/types';
import type { QueueSource } from '@/playback/queue/timeline';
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

/** Big Mode featured recent track: borderless artwork aligned with the 4-row column height, text + menu on the side. */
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
    <div className="group/hero flex h-[220px] w-[392px] shrink-0 snap-start items-center gap-4 py-[7.5px] lg:w-[424px] [contain:layout_style]">
      {/* Borderless 205px cover aligned top-to-bottom with the 4 adjacent track rows (7.5px–212.5px). */}
      <div className="group/art relative size-[205px] shrink-0 rounded-[var(--radius-artwork-large)]">
        <Artwork
          src={track.thumbnail}
          displayWidth={410}
          aspect={1}
          radius="var(--radius-artwork-large)"
          eager
        />
        {isCurrent && (
          <PlayingIndicator
            playing={isPlaying}
            className="pointer-events-none absolute bottom-2.5 left-2.5 z-1 group-hover/art:invisible"
          />
        )}
        <button
          type="button"
          aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          onClick={onPlayOrToggle}
          className="absolute inset-0 z-1 cursor-pointer rounded-[inherit] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-key/70"
        />
        <div className="pointer-events-none absolute inset-0 z-2 rounded-[inherit] bg-lockup-hover opacity-0 transition-opacity duration-100 ease-in group-focus-visible/art:opacity-100 group-hover/art:opacity-100">
          <button
            type="button"
            aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onPlayOrToggle();
            }}
            className="pointer-events-auto absolute bottom-2.5 left-2.5 grid size-[34px] place-items-center rounded-full bg-thin-material text-white transition-colors duration-100 group-hover/art:[backdrop-filter:saturate(180%)_blur(16px)] group-focus-visible/art:[backdrop-filter:saturate(180%)_blur(16px)] hover:bg-key-bg"
          >
            {isPlaying ? <PauseIcon size={16} /> : <PlayIcon size={16} className="translate-x-[0.5px]" />}
          </button>
        </div>
      </div>

      {/* Text + trailing three-dot menu matching the adjacent TrackLockup rows. */}
      <div className="flex min-w-0 flex-1 items-center gap-1.5 pr-1">
        <div className="flex min-w-0 flex-1 flex-col gap-1 overflow-x-clip">
          <div className="flex min-w-0 items-start gap-1">
            {albumTo ? (
              <PrefetchLink
                to={albumTo}
                className="line-clamp-2 min-w-0 text-[18px] leading-[22px] font-semibold tracking-[-0.015em] text-primary hover:underline"
              >
                {track.title}
              </PrefetchLink>
            ) : (
              <button
                type="button"
                onClick={openAlbum}
                className="line-clamp-2 min-w-0 cursor-pointer text-left text-[18px] leading-[22px] font-semibold tracking-[-0.015em] text-primary hover:underline"
              >
                {track.title}
              </button>
            )}
            {track.explicit && <ExplicitBadge />}
          </div>
          {track.artists.length > 0 && (
            <p className="truncate type-body text-secondary">
              {track.artists.map((credit, i) => {
                const artistTo = artistHref(credit.id);
                return (
                  <span key={`${credit.name}-${i}`}>
                    {i > 0 && ', '}
                    {artistTo ? (
                      <PrefetchLink to={artistTo} className="hover:underline">
                        {credit.name}
                      </PrefetchLink>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => openArtist(e, credit)}
                        className="cursor-pointer hover:underline"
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

        <TrackMenu
          track={track}
          className="grid size-7 flex-none place-items-center rounded-full opacity-0 transition-[opacity,color] duration-100 ease-in [color:var(--artist-icon,var(--keyColor))] group-hover/hero:opacity-100 focus-visible:opacity-100 hover:bg-quinary data-open:opacity-100"
        />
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
 * currently playing (or most recent) song rendered as a featured borderless
 * artwork + side caption beside the normal 4-row TrackLockup columns.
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
