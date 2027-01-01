import { Check, ChevronDown, Compass, ListMusic } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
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
import { TopNavSearch } from './TopNavSearch';
import { isSettingsPath, scrollPageToTop } from './navigationMemory';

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

type ActiveNavKey = 'home' | 'new' | 'explore' | 'library' | 'spotify' | 'search' | null;

function isLibraryBrowsePath(pathname: string): boolean {
  if (!pathname.startsWith('/browse/')) return false;
  let id: string;
  try {
    id = decodeURIComponent(pathname.slice('/browse/'.length)).toLowerCase();
  } catch {
    return false;
  }
  return (
    id.includes('recap') ||
    id.startsWith('femusic_history') ||
    id.startsWith('femusic_listen_again') ||
    id.startsWith('femusic_mixed_for_you') ||
    id.startsWith('femusic_liked_') ||
    id.startsWith('femusic_library_')
  );
}

function activeNavKeyFor(pathname: string, search: string): ActiveNavKey {
  if (pathname === '/' || pathname.startsWith('/home')) return 'home';
  if (pathname.startsWith('/new')) return 'new';
  if (
    pathname.startsWith('/library') ||
    pathname.startsWith('/downloads') ||
    pathname.startsWith('/playlist/') ||
    isLibraryBrowsePath(pathname)
  ) {
    return 'library';
  }
  if (pathname.startsWith('/spotify')) return 'spotify';
  if (pathname.startsWith('/search')) {
    return new URLSearchParams(search).get('q') ? 'search' : 'explore';
  }
  if (pathname.startsWith('/browse/')) return 'explore';
  return null;
}

const pillLink =
  'group relative z-1 inline-flex h-10 items-center gap-1.5 rounded-pill px-[14px] type-[500_16px/20px] tracking-[-0.008em] text-secondary transition-colors duration-200 hover:text-primary data-[active=true]:font-semibold data-[active=true]:text-[color-mix(in_srgb,var(--systemPrimary)_88%,transparent)]';

const pillIcon =
  'inline-grid size-5 flex-none place-items-center opacity-80 transition-[opacity,color] duration-250 [color:var(--artist-icon,currentColor)] group-hover:opacity-100 group-data-[active=true]:opacity-90';

const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties;

const chevronBtn =
  'inline-grid h-7 w-6 flex-none place-items-center rounded-full text-secondary opacity-70 transition-[opacity,background-color,color] duration-150 hover:bg-[color-mix(in_srgb,var(--systemPrimary)_12%,transparent)] hover:text-primary hover:opacity-100';

function LibraryMenuButton({
  active,
  registerRef,
  onPressNav,
  onClickNav,
}: {
  active: boolean;
  registerRef: (el: HTMLElement | null) => void;
  onPressNav: (to: string) => (e: React.PointerEvent<HTMLAnchorElement>) => void;
  onClickNav: (to: string, e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const playlists = useLibraryPlaylists();
  const activeSource = usePlayer((s) => (s.nowPlaying ? (s.queue[s.index]?.source ?? null) : null));
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = useCallback(() => setAnchor(null), []);
  const target = signedIn ? '/library/playlists' : '/downloads';

  return (
    <>
      <div
        ref={(el) => {
          wrapperRef.current = el;
          registerRef(el);
        }}
        style={noDrag}
        data-active={active}
        className="group relative z-1 inline-flex h-10 items-center rounded-pill pl-[14px] pr-1.5 text-secondary transition-colors duration-200 hover:text-primary data-[active=true]:font-semibold data-[active=true]:text-[color-mix(in_srgb,var(--systemPrimary)_88%,transparent)]"
      >
        <PrefetchNavLink
          to={target}
          state={{ restoreScroll: true }}
          onPointerDown={onPressNav(target)}
          onClick={(e) => onClickNav(target, e)}
          className="inline-flex h-full items-center gap-1.5 type-[500_16px/20px] tracking-[-0.008em] text-inherit group-data-[active=true]:font-semibold"
        >
          <AllPlaylistsIcon size={20} className={pillIcon} />
          <span>Library</span>
        </PrefetchNavLink>
        <button
          type="button"
          aria-label="Library menu"
          aria-haspopup="menu"
          aria-expanded={anchor !== null}
          onClick={() => setAnchor(anchor ? null : wrapperRef.current)}
          className={`ml-0.5 ${chevronBtn}`}
        >
          <ChevronDown
            size={13}
            strokeWidth={2.3}
            className={`transition-transform duration-200 ${anchor ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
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
                trailing={location.pathname === to ? <Check size={14} strokeWidth={2.6} className="text-key" /> : undefined}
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
              trailing={location.pathname === '/downloads' ? <Check size={14} strokeWidth={2.6} className="text-key" /> : undefined}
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
                trailing={location.pathname === '/library/playlists' ? <Check size={14} strokeWidth={2.6} className="text-key" /> : undefined}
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
  onPressNav,
  onClickNav,
}: {
  active: boolean;
  registerRef: (el: HTMLElement | null) => void;
  onPressNav: (to: string) => (e: React.PointerEvent<HTMLAnchorElement>) => void;
  onClickNav: (to: string, e: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const playlists = useSpotifyPlaylists();
  const activeSource = usePlayer((s) => (s.nowPlaying ? (s.queue[s.index]?.source ?? null) : null));
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = useCallback(() => setAnchor(null), []);

  return (
    <>
      <div
        ref={(el) => {
          wrapperRef.current = el;
          registerRef(el);
        }}
        style={noDrag}
        data-active={active}
        className="group relative z-1 inline-flex h-10 items-center rounded-pill pl-[14px] pr-1.5 text-secondary transition-colors duration-200 hover:text-primary data-[active=true]:font-semibold data-[active=true]:text-[color-mix(in_srgb,var(--systemPrimary)_88%,transparent)]"
      >
        <PrefetchNavLink
          to="/spotify"
          state={{ restoreScroll: true }}
          onPointerDown={onPressNav('/spotify')}
          onClick={(e) => onClickNav('/spotify', e)}
          className="inline-flex h-full items-center type-[500_16px/20px] tracking-[-0.008em] text-inherit group-data-[active=true]:font-semibold"
        >
          <span>Spotify</span>
        </PrefetchNavLink>
        <button
          type="button"
          aria-label="Spotify menu"
          aria-haspopup="menu"
          aria-expanded={anchor !== null}
          onClick={() => setAnchor(anchor ? null : wrapperRef.current)}
          className={`ml-0.5 ${chevronBtn}`}
        >
          <ChevronDown
            size={13}
            strokeWidth={2.3}
            className={`transition-transform duration-200 ${anchor ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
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
            trailing={location.pathname === '/spotify' ? <Check size={14} strokeWidth={2.6} className="text-key" /> : undefined}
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
  const spotifySignedIn = useSpotifySignedIn();
  const inSettings = isSettingsPath(location.pathname);

  const activeKey = activeNavKeyFor(location.pathname, location.search);
  const navRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<Partial<Record<Exclude<ActiveNavKey, null>, HTMLElement | null>>>({});
  const indicatorReadyRef = useRef(false);
  const lastNavWidthRef = useRef<number>(0);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const targetPosRef = useRef<{ left: number; width: number } | null>(null);
  const optimisticKeyRef = useRef<ActiveNavKey>(null);
  const activeKeyRef = useRef<ActiveNavKey>(activeKey);
  activeKeyRef.current = activeKey;
  const revertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const registerRef = useCallback(
    (key: Exclude<ActiveNavKey, null>) => (el: HTMLElement | null) => {
      itemRefs.current[key] = el;
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
      if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
    };
  }, []);

  // Apply resting pill vs. overhanging refractive liquid-glass lens (matching LiquidSwitch, zero re-renders).
  const applyIndicator = useCallback((animate: boolean, lens: boolean) => {
    const indicator = indicatorRef.current;
    const pos = targetPosRef.current;
    if (!indicator || !pos) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const expandW = lens ? 16 : 0;
    const restH = 40;
    const lensH = 54;
    const h = lens ? lensH : restH;
    const w = pos.width + expandW;
    const left = pos.left - expandW / 2;
    const top = (restH - h) / 2;

    // Fast-launch spring curve (no dead lead-in) so the pill moves on frame 1 like LiquidSwitch.
    indicator.style.transition =
      animate && !reducedMotion
        ? 'transform 0.3s cubic-bezier(0.2, 1.0, 0.3, 1), width 0.26s cubic-bezier(0.2, 1.0, 0.3, 1), height 0.26s cubic-bezier(0.2, 1.0, 0.3, 1), top 0.26s cubic-bezier(0.2, 1.0, 0.3, 1), background-color 0.18s ease-out, box-shadow 0.18s ease-out, opacity 0.14s ease-out'
        : 'none';
    indicator.style.width = `${w}px`;
    indicator.style.height = `${h}px`;
    indicator.style.top = `${top}px`;
    indicator.style.transform = `translate3d(${left.toFixed(2)}px, 0, 0)`;
    indicator.style.opacity = '1';
    indicator.style.backgroundColor = lens
      ? 'transparent'
      : 'color-mix(in srgb, var(--systemPrimary) 14%, transparent)';
    indicator.style.backdropFilter = lens ? 'blur(0.6px) saturate(1.38) contrast(1.06)' : 'none';
    indicator.style.boxShadow = lens
      ? '0 6px 20px rgba(0, 0, 0, 0.28), 0 0 0 0.75px rgba(255, 255, 255, 0.24), inset 0 1px 1px rgba(255, 255, 255, 0.34), inset 0 -1px 2px rgba(0, 0, 0, 0.22)'
      : 'inset 0 0.5px 0 rgb(255 255 255 / 0.3), 0 2px 12px rgb(0 0 0 / 0.2)';
  }, []);

  const moveToKey = useCallback(
    (key: ActiveNavKey, animate: boolean) => {
      const nav = navRef.current;
      const indicator = indicatorRef.current;
      const target = key ? itemRefs.current[key] : null;
      if (!nav || !indicator) return;
      if (!target) {
        targetPosRef.current = null;
        indicator.style.opacity = '0';
        return;
      }

      const navRect = nav.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      if (targetRect.width === 0 || navRect.width === 0) return;

      const prev = targetPosRef.current;
      targetPosRef.current = { left: targetRect.left - navRect.left, width: targetRect.width };
      lastNavWidthRef.current = navRect.width;

      const moved = Boolean(prev && Math.abs(prev.left - targetPosRef.current.left) > 2);
      if (animate && moved) {
        if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
        applyIndicator(true, true);
        pulseTimerRef.current = setTimeout(() => applyIndicator(true, false), 220);
      } else {
        applyIndicator(animate, false);
      }
    },
    [applyIndicator],
  );

  const pointerNavigatedRef = useRef<Exclude<ActiveNavKey, null> | null>(null);

  // Fire both the pill slide/glass-lens pulse and route navigation immediately on press (0ms latency).
  const onTabPress = useCallback(
    (key: Exclude<ActiveNavKey, null>, to: string) => (e: React.PointerEvent<HTMLAnchorElement>) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || key === activeKey) return;
      optimisticKeyRef.current = key;
      pointerNavigatedRef.current = key;
      moveToKey(key, true);
      if (revertTimerRef.current) clearTimeout(revertTimerRef.current);
      revertTimerRef.current = setTimeout(() => {
        if (optimisticKeyRef.current === key) {
          optimisticKeyRef.current = null;
          moveToKey(activeKeyRef.current, true);
        }
      }, 450);
      navigate(to, { state: { restoreScroll: true } });
    },
    [activeKey, moveToKey, navigate],
  );

  // Keep the pill glued to its tab whenever the nav bar resizes (e.g. Search expanding/collapsing).
  // Kept in its own effect so early returns in route-sync never detach the observer.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const observer = new ResizeObserver(() => {
      const nextW = nav.getBoundingClientRect().width;
      if (Math.abs(nextW - lastNavWidthRef.current) > 0.5) {
        const key = optimisticKeyRef.current ?? activeKeyRef.current;
        moveToKey(key, false);
      }
    });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [moveToKey, spotifySignedIn]);

  // Sync on route changes (skips redundant re-trigger when already jumped on pointerdown).
  useLayoutEffect(() => {
    if (revertTimerRef.current) {
      clearTimeout(revertTimerRef.current);
      revertTimerRef.current = null;
    }
    if (optimisticKeyRef.current && optimisticKeyRef.current === activeKey) {
      optimisticKeyRef.current = null;
      return;
    }
    optimisticKeyRef.current = null;
    moveToKey(activeKey, indicatorReadyRef.current);
    indicatorReadyRef.current = true;
  }, [activeKey, location.pathname, location.search, spotifySignedIn, moveToKey]);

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
        <div ref={navRef} className="relative flex h-10 select-none items-center gap-0.5">
          <span
            ref={indicatorRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 z-0 h-10 rounded-pill border border-white/10 opacity-0 will-change-[transform,width,height,top]"
          />
          <PrefetchNavLink
            ref={registerRef('home')}
            to="/home"
            state={{ restoreScroll: true }}
            data-active={activeKey === 'home'}
            className={pillLink}
            onPointerDown={onTabPress('home', '/home')}
            onClick={(e) => {
              if (pointerNavigatedRef.current === 'home') {
                pointerNavigatedRef.current = null;
                e.preventDefault();
                return;
              }
              onNavClick('/home', e);
            }}
          >
            <HomeIcon size={20} className={pillIcon} />
            <span>Home</span>
          </PrefetchNavLink>
          <PrefetchNavLink
            ref={registerRef('new')}
            to="/new"
            state={{ restoreScroll: true }}
            data-active={activeKey === 'new'}
            className={pillLink}
            onPointerDown={onTabPress('new', '/new')}
            onClick={(e) => {
              if (pointerNavigatedRef.current === 'new') {
                pointerNavigatedRef.current = null;
                e.preventDefault();
                return;
              }
              onNavClick('/new', e);
            }}
          >
            <NewIcon size={20} className={pillIcon} />
            <span>New</span>
          </PrefetchNavLink>
          <TopNavSearch
            active={activeKey === 'search'}
            registerRef={registerRef('search')}
            onNavigateStart={() => {
              optimisticKeyRef.current = 'search';
              moveToKey('search', true);
            }}
          />
          <PrefetchNavLink
            ref={registerRef('explore')}
            to="/search"
            state={{ restoreScroll: true }}
            data-active={activeKey === 'explore'}
            className={pillLink}
            onPointerDown={onTabPress('explore', '/search')}
            onClick={(e) => {
              if (pointerNavigatedRef.current === 'explore') {
                pointerNavigatedRef.current = null;
                e.preventDefault();
                return;
              }
              if (location.pathname === '/search' && !location.search) {
                e.preventDefault();
                scrollPageToTop();
              }
            }}
          >
            <Compass size={20} strokeWidth={1.7} className={pillIcon} />
            <span>Explore</span>
          </PrefetchNavLink>
          <LibraryMenuButton
            active={activeKey === 'library'}
            registerRef={registerRef('library')}
            onPressNav={(to) => onTabPress('library', to)}
            onClickNav={(to, e) => {
              if (pointerNavigatedRef.current === 'library') {
                pointerNavigatedRef.current = null;
                e.preventDefault();
                return;
              }
              onNavClick(to, e);
            }}
          />
          {spotifySignedIn && (
            <SpotifyMenuButton
              active={activeKey === 'spotify'}
              registerRef={registerRef('spotify')}
              onPressNav={(to) => onTabPress('spotify', to)}
              onClickNav={(to, e) => {
                if (pointerNavigatedRef.current === 'spotify') {
                  pointerNavigatedRef.current = null;
                  e.preventDefault();
                  return;
                }
                onNavClick(to, e);
              }}
            />
          )}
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
