import { ChevronDown, ListMusic } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Menu, MenuHeader, MenuItem, MenuSeparator } from '@/components/Menu';
import { PrefetchNavLink } from '@/components/PrefetchLink';
import {
  AlbumsIcon,
  AllPlaylistsIcon,
  ArtistsIcon,
  DownloadsNavIcon,
  HomeIcon,
  MadeForYouIcon,
  NewIcon,
  RecentlyAddedIcon,
  SearchIcon,
  SongsIcon,
  type NavIconProps,
} from '@/components/icons/NavIcons';
import { Artwork } from '@/components/music/Artwork';
import { hrefFor } from '@/components/music/links';
import { isQueueSourceCurrent } from '@/components/music/nowPlayingMatch';
import { PlayingIndicator } from '@/components/music/PlayingIndicator';
import { config } from '@/config';
import { LIBRARY_SECTIONS, type LibrarySection } from '@/data/music/library';
import { useLibraryPlaylists, useSignedIn } from '@/data/music/queries';
import { useSpotifyPlaylists } from '@/data/spotify/queries';
import { desktop } from '@/desktop';
import { useSpotifySignedIn } from '@/extension/useSpotifyAuth';
import { usePlayer } from '@/state/player';
import { HeaderActions } from './HeaderActions';
import { getLastSearchHref, isSettingsPath, scrollPageToTop } from './navigationMemory';

const MAC_TRAFFIC_LIGHTS = desktop?.platform === 'darwin';

const LIBRARY_ICONS: Record<Exclude<LibrarySection, 'playlists'>, (props: NavIconProps) => React.ReactNode> = {
  recent: RecentlyAddedIcon,
  artists: ArtistsIcon,
  albums: AlbumsIcon,
  songs: SongsIcon,
  'made-for-you': MadeForYouIcon,
};

const LIBRARY_LINKS = [
  ...(Object.keys(LIBRARY_ICONS) as (keyof typeof LIBRARY_ICONS)[]).map((section) => ({
    to: `/library/${section}`,
    label: LIBRARY_SECTIONS[section].title,
    Icon: LIBRARY_ICONS[section],
  })),
  { to: '/downloads', label: 'Downloads', Icon: DownloadsNavIcon },
];

type ActiveNavKey = 'home' | 'new' | 'library' | 'spotify' | 'search' | null;

function activeNavKeyFor(pathname: string): ActiveNavKey {
  if (pathname === '/' || pathname.startsWith('/home')) return 'home';
  if (pathname.startsWith('/new')) return 'new';
  if (pathname.startsWith('/library') || pathname.startsWith('/downloads') || pathname.startsWith('/playlist/')) {
    return 'library';
  }
  if (pathname.startsWith('/spotify')) return 'spotify';
  if (pathname.startsWith('/search')) return 'search';
  return null;
}

const pillLink =
  'group relative z-1 inline-flex h-10 items-center gap-2 rounded-pill px-[19px] type-[500_16px/20px] tracking-[-0.008em] text-secondary transition-colors duration-200 hover:text-primary data-[active=true]:font-semibold data-[active=true]:text-[color-mix(in_srgb,var(--systemPrimary)_88%,transparent)]';

const pillIcon =
  'inline-grid size-5 flex-none place-items-center opacity-80 transition-[opacity,color] duration-250 [color:var(--artist-icon,currentColor)] group-hover:opacity-100 group-data-[active=true]:opacity-90';

const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties;

function LibraryMenuButton({
  active,
  registerRef,
}: {
  active: boolean;
  registerRef: (el: HTMLElement | null) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const playlists = useLibraryPlaylists();
  const activeSource = usePlayer((s) => (s.nowPlaying ? (s.queue[s.index]?.source ?? null) : null));
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = useCallback(() => setAnchor(null), []);

  return (
    <>
      <button
        ref={registerRef}
        type="button"
        style={noDrag}
        data-active={active}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        className={pillLink}
      >
        <AllPlaylistsIcon size={20} className={pillIcon} />
        <span>Library</span>
        <ChevronDown
          size={13}
          strokeWidth={2.3}
          className={`opacity-65 transition-transform duration-200 ${anchor ? 'rotate-180' : ''}`}
        />
      </button>
      {anchor && (
        <Menu
          anchor={anchor}
          placement="below-start"
          onClose={close}
          label="Library"
          panelClassName="max-w-[300px] min-w-[230px]"
        >
          <MenuHeader>Library</MenuHeader>
          {signedIn ? (
            LIBRARY_LINKS.map(({ to, label, Icon }) => (
              <MenuItem
                key={to}
                icon={<Icon size={18} />}
                checked={location.pathname === to}
                onSelect={() => {
                  close();
                  navigate(to, { state: { restoreScroll: true } });
                }}
              >
                {label}
              </MenuItem>
            ))
          ) : (
            <MenuItem
              icon={<DownloadsNavIcon size={18} />}
              checked={location.pathname === '/downloads'}
              onSelect={() => {
                close();
                navigate('/downloads', { state: { restoreScroll: true } });
              }}
            >
              Downloads
            </MenuItem>
          )}
          {signedIn && (
            <>
              <MenuSeparator />
              <MenuHeader>Playlists</MenuHeader>
              <MenuItem
                icon={<AllPlaylistsIcon size={18} />}
                checked={location.pathname === '/library/playlists'}
                onSelect={() => {
                  close();
                  navigate('/library/playlists', { state: { restoreScroll: true } });
                }}
              >
                {LIBRARY_SECTIONS.playlists.title}
              </MenuItem>
              {playlists.data?.map((playlist) => {
                const to = hrefFor(playlist) ?? '/library/playlists';
                const isCurrent = isQueueSourceCurrent(activeSource, 'playlist', playlist.id);
                return (
                  <MenuItem
                    key={playlist.id}
                    icon={
                      playlist.thumbnail ? (
                        <span className="size-5 flex-none overflow-hidden rounded-[5px]">
                          <Artwork src={playlist.thumbnail} displayWidth={40} radius="5px" />
                        </span>
                      ) : (
                        <ListMusic size={15} strokeWidth={1.8} />
                      )
                    }
                    trailing={
                      isCurrent ? (
                        <PlayingIndicator
                          playing={playing}
                          plate={false}
                          className="[color:var(--artist-icon,var(--keyColor))]"
                        />
                      ) : undefined
                    }
                    onSelect={() => {
                      close();
                      navigate(to, { state: { restoreScroll: true } });
                    }}
                  >
                    {playlist.title}
                  </MenuItem>
                );
              })}
            </>
          )}
        </Menu>
      )}
    </>
  );
}

function SpotifyMenuButton({
  active,
  registerRef,
}: {
  active: boolean;
  registerRef: (el: HTMLElement | null) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const playlists = useSpotifyPlaylists();
  const activeSource = usePlayer((s) => (s.nowPlaying ? (s.queue[s.index]?.source ?? null) : null));
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = useCallback(() => setAnchor(null), []);

  return (
    <>
      <button
        ref={registerRef}
        type="button"
        style={noDrag}
        data-active={active}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        className={pillLink}
      >
        <span>Spotify</span>
        <ChevronDown
          size={13}
          strokeWidth={2.3}
          className={`opacity-65 transition-transform duration-200 ${anchor ? 'rotate-180' : ''}`}
        />
      </button>
      {anchor && (
        <Menu
          anchor={anchor}
          placement="below-start"
          onClose={close}
          label="Spotify"
          panelClassName="max-w-[300px] min-w-[230px]"
        >
          <MenuHeader>Spotify</MenuHeader>
          <MenuItem
            icon={<AllPlaylistsIcon size={18} />}
            checked={location.pathname === '/spotify'}
            onSelect={() => {
              close();
              navigate('/spotify', { state: { restoreScroll: true } });
            }}
          >
            All Spotify Playlists
          </MenuItem>
          {playlists.data?.length ? <MenuSeparator /> : null}
          {playlists.data?.map((playlist) => {
            const isCurrent = isQueueSourceCurrent(activeSource, 'spotify-playlist', playlist.id);
            return (
              <MenuItem
                key={playlist.id}
                icon={<ListMusic size={15} strokeWidth={1.8} />}
                trailing={
                  isCurrent ? (
                    <PlayingIndicator
                      playing={playing}
                      plate={false}
                      className="[color:var(--artist-icon,var(--keyColor))]"
                    />
                  ) : undefined
                }
                onSelect={() => {
                  close();
                  navigate(`/spotify/playlist/${encodeURIComponent(playlist.id)}`, { state: { restoreScroll: true } });
                }}
              >
                {playlist.name}
              </MenuItem>
            );
          })}
        </Menu>
      )}
    </>
  );
}

/**
 * Big Mode TV-style floating navigation (replaces the left sidebar on `sm:` and wider):
 * Pure BitChord logo mark on the left, a floating glass capsule with a spring-sliding
 * active pill in the center, and a matching floating capsule on the right.
 */
export function TopNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const spotifySignedIn = useSpotifySignedIn();
  const inSettings = isSettingsPath(location.pathname);

  const activeKey = activeNavKeyFor(location.pathname);
  const navRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<Partial<Record<Exclude<ActiveNavKey, null>, HTMLElement | null>>>({});
  const indicatorReadyRef = useRef(false);
  const prevPosRef = useRef<{ left: number; width: number } | null>(null);
  const animRef = useRef<Animation | null>(null);
  const lastNavWidthRef = useRef<number>(0);

  // Drag-scrubbing state for the active liquid-glass pill.
  const [dragging, setDragging] = useState(false);
  const [dragHoverKey, setDragHoverKey] = useState<ActiveNavKey>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    grabOffset: number;
    active: boolean;
    lastX: number;
    lastT: number;
    vx: number;
    liveLeft: number;
    liveWidth: number;
    hoverKey: ActiveNavKey;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const dragFromRef = useRef<{ left: number; width: number } | null>(null);

  const registerRef = useCallback(
    (key: Exclude<ActiveNavKey, null>) => (el: HTMLElement | null) => {
      itemRefs.current[key] = el;
    },
    [],
  );

  const searchTarget = location.pathname !== '/search' ? getLastSearchHref() : '/search';
  const sameSearch = `${location.pathname}${location.search}` === searchTarget;

  const routeForKey = useCallback(
    (key: Exclude<ActiveNavKey, null>): string => {
      if (key === 'home') return '/home';
      if (key === 'new') return '/new';
      if (key === 'library') return signedIn ? '/library/playlists' : '/downloads';
      if (key === 'spotify') return '/spotify';
      return searchTarget;
    },
    [signedIn, searchTarget],
  );

  const findClosestTab = useCallback((centerX: number): { key: Exclude<ActiveNavKey, null>; left: number; width: number } | null => {
    const nav = navRef.current;
    if (!nav) return null;
    const navRect = nav.getBoundingClientRect();
    let best: { key: Exclude<ActiveNavKey, null>; left: number; width: number; dist: number } | null = null;
    for (const [k, el] of Object.entries(itemRefs.current) as [Exclude<ActiveNavKey, null>, HTMLElement | null][]) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const left = r.left - navRect.left;
      const dist = Math.abs(centerX - (left + r.width / 2));
      if (!best || dist < best.dist) best = { key: k, left, width: r.width, dist };
    }
    return best ? { key: best.key, left: best.left, width: best.width } : null;
  }, []);

  const applyPillVisual = (left: number, width: number, lifted: boolean, stretch = 0) => {
    const indicator = indicatorRef.current;
    if (!indicator) return;
    indicator.style.transition = 'none';
    indicator.style.opacity = '1';
    indicator.style.width = `${width + stretch}px`;
    indicator.style.transform = `translate3d(${left - stretch / 2}px, 0, 0) scaleY(${lifted ? 1.07 : 1})`;
    indicator.style.filter = lifted ? 'brightness(1.2)' : '';
    indicator.style.boxShadow = lifted
      ? 'inset 0 0.5px 0 rgb(255 255 255 / 0.42), 0 6px 20px rgb(0 0 0 / 0.28)'
      : '';
  };

  const onNavPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const nav = navRef.current;
    const indicator = indicatorRef.current;
    if (!nav || !indicator) return;
    const navRect = nav.getBoundingClientRect();
    const x = e.clientX - navRect.left;
    const liveRect = animRef.current ? indicator.getBoundingClientRect() : null;
    const currentLeft = liveRect ? liveRect.left - navRect.left : prevPosRef.current?.left ?? x;
    const currentWidth = liveRect ? liveRect.width : prevPosRef.current?.width ?? 90;
    const insidePill = x >= currentLeft && x <= currentLeft + currentWidth;

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      grabOffset: insidePill ? x - currentLeft : currentWidth / 2,
      active: false,
      lastX: e.clientX,
      lastT: performance.now(),
      vx: 0,
      liveLeft: currentLeft,
      liveWidth: currentWidth,
      hoverKey: activeKey,
    };
  };

  const onNavPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const nav = navRef.current;
    const indicator = indicatorRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !nav || !indicator) return;

    const dx = e.clientX - drag.startX;
    if (!drag.active) {
      if (Math.abs(dx) < 6) return;
      drag.active = true;
      animRef.current?.cancel();
      animRef.current = null;
      nav.setPointerCapture(e.pointerId);
      setDragging(true);
    }

    const now = performance.now();
    const dt = Math.max(8, now - drag.lastT);
    const instantVx = (e.clientX - drag.lastX) / dt;
    drag.vx = drag.vx * 0.65 + instantVx * 0.35;
    drag.lastX = e.clientX;
    drag.lastT = now;

    const navRect = nav.getBoundingClientRect();
    const rawLeft = e.clientX - navRect.left - drag.grabOffset;
    const closest = findClosestTab(rawLeft + drag.liveWidth / 2);
    const targetW = closest?.width ?? drag.liveWidth;
    drag.liveWidth += (targetW - drag.liveWidth) * 0.28;

    // Gentle elastic rubber-band past the capsule ends.
    const maxLeft = Math.max(0, navRect.width - drag.liveWidth);
    let clampedLeft = rawLeft;
    if (rawLeft < 0) clampedLeft = rawLeft * 0.22;
    else if (rawLeft > maxLeft) clampedLeft = maxLeft + (rawLeft - maxLeft) * 0.22;

    drag.liveLeft = clampedLeft;
    const velocityStretch = Math.min(18, Math.abs(drag.vx) * 14);
    applyPillVisual(clampedLeft, drag.liveWidth, true, velocityStretch);

    if (closest && closest.key !== drag.hoverKey) {
      drag.hoverKey = closest.key;
      setDragHoverKey(closest.key);
    }
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    const nav = navRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;

    if (!drag.active) return;
    if (nav?.hasPointerCapture(e.pointerId)) nav.releasePointerCapture(e.pointerId);
    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 120);

    setDragging(false);
    setDragHoverKey(null);

    const closest = !cancelled ? findClosestTab(drag.liveLeft + drag.liveWidth / 2) : null;
    dragFromRef.current = { left: drag.liveLeft, width: drag.liveWidth };

    // Reset lifted inline chrome so the spring animation glides cleanly back to resting glass.
    const indicator = indicatorRef.current;
    if (indicator) {
      indicator.style.filter = '';
      indicator.style.boxShadow = '';
    }

    if (closest && closest.key !== activeKey) {
      navigate(routeForKey(closest.key), { state: { restoreScroll: true } });
      return;
    }

    // Released back on the same tab (or cancelled): spring smoothly back into place.
    const settleTarget = closest ?? (activeKey ? findClosestTab((prevPosRef.current?.left ?? 0) + (prevPosRef.current?.width ?? 0) / 2) : null);
    if (indicator && settleTarget) {
      const from = dragFromRef.current;
      dragFromRef.current = null;
      indicator.style.width = `${settleTarget.width}px`;
      indicator.style.transform = `translate3d(${settleTarget.left}px, 0, 0)`;
      animRef.current?.cancel();
      animRef.current = indicator.animate(
        [
          {
            transform: `translate3d(${from.left}px, 0, 0) scaleY(1.06)`,
            width: `${from.width}px`,
            filter: 'brightness(1.18)',
          },
          {
            transform: `translate3d(${settleTarget.left}px, 0, 0) scaleY(1)`,
            width: `${settleTarget.width}px`,
            filter: 'brightness(1)',
          },
        ],
        { duration: 480, easing: 'cubic-bezier(0.18, 1.08, 0.32, 1)', fill: 'none' },
      );
      animRef.current.onfinish = () => {
        animRef.current = null;
      };
      prevPosRef.current = { left: settleTarget.left, width: settleTarget.width };
    } else {
      dragFromRef.current = null;
    }
  };

  // Glide the luminous liquid-glass indicator pill with silky Apple-style elastic stretch on route changes.
  useLayoutEffect(() => {
    const syncIndicator = (animate: boolean) => {
      const nav = navRef.current;
      const indicator = indicatorRef.current;
      const target = activeKey ? itemRefs.current[activeKey] : null;
      if (!nav || !indicator) return;
      if (!target) {
        animRef.current?.cancel();
        animRef.current = null;
        indicator.style.opacity = '0';
        prevPosRef.current = null;
        return;
      }

      const navRect = nav.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      if (targetRect.width === 0 || navRect.width === 0) return;
      const toLeft = targetRect.left - navRect.left;
      const toWidth = targetRect.width;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const liveRect = animRef.current ? indicator.getBoundingClientRect() : null;
      const fromPos = dragFromRef.current
        ? dragFromRef.current
        : liveRect
          ? { left: liveRect.left - navRect.left, width: liveRect.width }
          : prevPosRef.current;
      const fromDrag = Boolean(dragFromRef.current);
      dragFromRef.current = null;

      animRef.current?.cancel();
      animRef.current = null;

      // Always commit final resting styles so layout is exact once the animation ends.
      indicator.style.transition = 'none';
      indicator.style.filter = '';
      indicator.style.boxShadow = '';
      indicator.style.width = `${toWidth}px`;
      indicator.style.transform = `translate3d(${toLeft}px, 0, 0)`;
      indicator.style.opacity = '1';

      const distance = fromPos ? Math.abs(toLeft - fromPos.left) : 0;
      if (animate && !reducedMotion && fromPos && (distance > 1.5 || fromDrag)) {
        const movingRight = toLeft > fromPos.left;
        const stretch = fromDrag ? 0 : Math.min(28, Math.max(8, distance * 0.18));
        const midLeft = movingRight
          ? fromPos.left + (toLeft - fromPos.left) * 0.44
          : toLeft + (fromPos.left - toLeft) * 0.28 - stretch * 0.32;
        const midWidth = Math.max(fromPos.width, toWidth) + stretch;

        animRef.current = indicator.animate(
          fromDrag
            ? [
                {
                  transform: `translate3d(${fromPos.left}px, 0, 0) scaleY(1.07)`,
                  width: `${fromPos.width}px`,
                  filter: 'brightness(1.2)',
                },
                {
                  transform: `translate3d(${toLeft}px, 0, 0) scaleY(1)`,
                  width: `${toWidth}px`,
                  filter: 'brightness(1)',
                },
              ]
            : [
                {
                  transform: `translate3d(${fromPos.left}px, 0, 0) scaleY(1)`,
                  width: `${fromPos.width}px`,
                  filter: 'brightness(1)',
                },
                {
                  transform: `translate3d(${midLeft}px, 0, 0) scaleY(0.94)`,
                  width: `${midWidth}px`,
                  filter: 'brightness(1.2)',
                  offset: 0.38,
                },
                {
                  transform: `translate3d(${toLeft}px, 0, 0) scaleY(1)`,
                  width: `${toWidth}px`,
                  filter: 'brightness(1)',
                },
              ],
          {
            duration: fromDrag ? 460 : 520,
            easing: 'cubic-bezier(0.18, 1.08, 0.32, 1)',
            fill: 'none',
          },
        );
        animRef.current.onfinish = () => {
          animRef.current = null;
        };
      }

      prevPosRef.current = { left: toLeft, width: toWidth };
      lastNavWidthRef.current = navRect.width;
    };

    syncIndicator(indicatorReadyRef.current);
    indicatorReadyRef.current = true;

    const nav = navRef.current;
    if (!nav) return;
    // Only snap when the nav bar genuinely resizes (ignoring tiny width shifts from active font-weight).
    const observer = new ResizeObserver(() => {
      const nextW = nav.getBoundingClientRect().width;
      if (Math.abs(nextW - lastNavWidthRef.current) > 8 && !animRef.current && !dragRef.current?.active) {
        syncIndicator(false);
      }
    });
    observer.observe(nav);
    return () => {
      observer.disconnect();
    };
  }, [activeKey, location.pathname, spotifySignedIn]);

  useEffect(() => () => animRef.current?.cancel(), []);

  // Deepen the floating capsules slightly once the page scrolls underneath them.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const scroller = document.getElementById('scrollable-page');
    if (!scroller) return;
    const onScroll = () => setScrolled(scroller.scrollTop > 12);
    onScroll();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, []);

  const onNavClick = (to: string, e: MouseEvent<HTMLAnchorElement>) => {
    if (location.pathname === to) {
      e.preventDefault();
      scrollPageToTop();
    }
  };

  const displayActiveKey = dragging && dragHoverKey ? dragHoverKey : activeKey;

  const capsuleStyle = `pointer-events-auto glass-pill relative flex flex-none items-center rounded-pill p-1 transition-[background-color,box-shadow,transform] duration-250 ${
    scrolled
      ? 'bg-[color-mix(in_srgb,var(--glassMaterialBackground)_92%,var(--pageBG))]! shadow-[inset_0_0.5px_0_rgb(255_255_255/0.26),0_14px_38px_rgb(0_0_0/0.34)]!'
      : 'shadow-[inset_0_0.5px_0_rgb(255_255_255/0.2),0_8px_28px_rgb(0_0_0/0.22)]!'
  }`;

  return (
    <header
      aria-label="Main"
      className="pointer-events-none isolate absolute inset-x-0 top-0 z-(--z-web-chrome) hidden h-(--top-nav-height) items-start justify-center px-6 pt-[52px] sm:flex"
    >
      {/* Invisible frameless drag strip strictly above the pills, kept clear of the left traffic lights. */}
      {config.desktop && (
        <div
          aria-hidden="true"
          className={`pointer-events-auto absolute top-0 right-0 -z-1 h-[48px] ${desktop?.windowControls || MAC_TRAFFIC_LIGHTS ? 'left-[84px]' : 'left-0'}`}
          style={{ WebkitAppRegion: 'drag' } as CSSProperties}
        />
      )}

      {/* Center floating glass pill: Primary Nav */}
      <nav aria-label="Primary" style={noDrag} className={`${capsuleStyle} h-[50px] max-w-full gap-0.5 px-1.5`}>
        <div
          ref={navRef}
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={onNavPointerDown}
          onPointerMove={onNavPointerMove}
          onPointerUp={(e) => finishDrag(e, false)}
          onPointerCancel={(e) => finishDrag(e, true)}
          onClickCapture={(e) => {
            if (suppressClickRef.current) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          className={`relative flex h-10 touch-none select-none items-center gap-1 ${dragging ? 'cursor-grabbing' : ''}`}
        >
          <span
            ref={indicatorRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-0 z-0 rounded-pill border border-white/10 bg-[color-mix(in_srgb,var(--systemPrimary)_14%,transparent)] opacity-0 shadow-[inset_0_0.5px_0_rgb(255_255_255/0.3),0_2px_12px_rgb(0_0_0/0.2)] will-change-[transform,width]"
          />
          <PrefetchNavLink
            ref={registerRef('home')}
            to="/home"
            state={{ restoreScroll: true }}
            data-active={displayActiveKey === 'home'}
            className={pillLink}
            onClick={(e) => onNavClick('/home', e)}
          >
            <HomeIcon size={20} className={pillIcon} />
            <span>Home</span>
          </PrefetchNavLink>
          <PrefetchNavLink
            ref={registerRef('new')}
            to="/new"
            state={{ restoreScroll: true }}
            data-active={displayActiveKey === 'new'}
            className={pillLink}
            onClick={(e) => onNavClick('/new', e)}
          >
            <NewIcon size={20} className={pillIcon} />
            <span>New</span>
          </PrefetchNavLink>
          <LibraryMenuButton active={displayActiveKey === 'library'} registerRef={registerRef('library')} />
          {spotifySignedIn && (
            <SpotifyMenuButton active={displayActiveKey === 'spotify'} registerRef={registerRef('spotify')} />
          )}
          <PrefetchNavLink
            ref={registerRef('search')}
            to={searchTarget}
            state={{ restoreScroll: true }}
            data-active={displayActiveKey === 'search'}
            className={pillLink}
            onClick={(e) => {
              if (sameSearch) {
                e.preventDefault();
                scrollPageToTop();
                document.querySelector<HTMLInputElement>('main input[type="search"]')?.focus();
              }
            }}
          >
            <SearchIcon size={20} className={pillIcon} />
            <span className="max-md:hidden">Search</span>
          </PrefetchNavLink>
        </div>
      </nav>

      {/* Right: Separate Android-style ArtworkPageActions glass pill (downloads/updates + avatar). */}
      {!inSettings && (
        <div
          className="pointer-events-auto absolute top-[52px] right-(--body-gutter) flex h-[50px] items-center"
          style={noDrag}
        >
          <HeaderActions scrolled={scrolled} />
        </div>
      )}
    </header>
  );
}
