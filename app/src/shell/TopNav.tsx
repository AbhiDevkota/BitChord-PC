import { ChevronDown, ListMusic } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Menu, MenuHeader, MenuItem, MenuSeparator } from '@/components/Menu';
import { PrefetchLink, PrefetchNavLink } from '@/components/PrefetchLink';
import { LogoMark } from '@/components/icons/LogoMark';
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
  'group relative z-1 inline-flex h-10 items-center gap-2 rounded-pill px-[18px] type-[500_14.5px/18px] tracking-[-0.006em] text-secondary transition-colors duration-200 hover:text-primary data-[active=true]:font-semibold data-[active=true]:text-primary';

const pillIcon =
  'inline-grid size-[18px] flex-none place-items-center opacity-80 transition-[opacity,color] duration-200 [color:var(--artist-icon,currentColor)] group-hover:opacity-100 group-data-[active=true]:opacity-100 group-data-[active=true]:[color:var(--artist-icon,var(--keyColor))]';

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
        <AllPlaylistsIcon size={17} className={pillIcon} />
        <span>Library</span>
        <ChevronDown
          size={12}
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
          size={12}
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
  const spotifySignedIn = useSpotifySignedIn();
  const inSettings = isSettingsPath(location.pathname);

  const activeKey = activeNavKeyFor(location.pathname);
  const navRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<Partial<Record<Exclude<ActiveNavKey, null>, HTMLElement | null>>>({});
  const indicatorReadyRef = useRef(false);

  const registerRef = useCallback(
    (key: Exclude<ActiveNavKey, null>) => (el: HTMLElement | null) => {
      itemRefs.current[key] = el;
    },
    [],
  );

  // Glide the luminous active indicator pill behind whichever nav item matches the route.
  useLayoutEffect(() => {
    const syncIndicator = (animate: boolean) => {
      const nav = navRef.current;
      const indicator = indicatorRef.current;
      const target = activeKey ? itemRefs.current[activeKey] : null;
      if (!nav || !indicator) return;
      if (!target) {
        indicator.style.opacity = '0';
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const left = targetRect.left - navRect.left;
      indicator.style.transition = animate
        ? 'transform 0.42s var(--spring-soft), width 0.36s var(--spring-soft), opacity 0.18s ease-out'
        : 'none';
      indicator.style.width = `${targetRect.width}px`;
      indicator.style.transform = `translate3d(${left}px, 0, 0)`;
      indicator.style.opacity = '1';
    };

    syncIndicator(indicatorReadyRef.current);
    indicatorReadyRef.current = true;

    const nav = navRef.current;
    if (!nav) return;
    const observer = new ResizeObserver(() => syncIndicator(false));
    observer.observe(nav);
    return () => observer.disconnect();
  }, [activeKey, spotifySignedIn]);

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

  const searchTarget = location.pathname !== '/search' ? getLastSearchHref() : '/search';
  const sameSearch = `${location.pathname}${location.search}` === searchTarget;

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

      {/* Left: Pure BitChord logo mark aligned flush with the page gutter on the pills' midline */}
      <div
        className="pointer-events-auto absolute top-[52px] left-(--body-gutter) flex h-[50px] items-center"
        style={noDrag}
      >
        <PrefetchLink
          to="/home"
          state={{ restoreScroll: true }}
          className="-ml-2.5 inline-flex h-11 items-center justify-center rounded-full px-2.5 opacity-95 transition-[opacity,transform,background-color,box-shadow] duration-200 hover:scale-[1.04] hover:bg-[color-mix(in_srgb,var(--systemPrimary)_8%,transparent)] hover:opacity-100 hover:shadow-[inset_0_0.5px_0_rgb(255_255_255/0.16)] active:scale-95"
          aria-label="BitChord, Home"
          onClick={(e) => onNavClick('/home', e)}
        >
          <LogoMark size={48} className="transition-colors duration-200 [color:var(--artist-icon,var(--systemPrimary))]" />
        </PrefetchLink>
      </div>

      {/* Center floating glass pill: Primary Nav */}
      <nav aria-label="Primary" style={noDrag} className={`${capsuleStyle} h-[50px] max-w-full gap-0.5 px-1.5`}>
        <div ref={navRef} className="relative flex h-10 items-center gap-1">
          <span
            ref={indicatorRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-0 z-0 rounded-pill bg-[color-mix(in_srgb,var(--systemPrimary)_14%,transparent)] opacity-0 shadow-[inset_0_0.5px_0_rgb(255_255_255/0.24),0_2px_10px_rgb(0_0_0/0.16)] will-change-[transform,width]"
          />
          <PrefetchNavLink
            ref={registerRef('home')}
            to="/home"
            state={{ restoreScroll: true }}
            data-active={activeKey === 'home'}
            className={pillLink}
            onClick={(e) => onNavClick('/home', e)}
          >
            <HomeIcon size={18} className={pillIcon} />
            <span>Home</span>
          </PrefetchNavLink>
          <PrefetchNavLink
            ref={registerRef('new')}
            to="/new"
            state={{ restoreScroll: true }}
            data-active={activeKey === 'new'}
            className={pillLink}
            onClick={(e) => onNavClick('/new', e)}
          >
            <NewIcon size={18} className={pillIcon} />
            <span>New</span>
          </PrefetchNavLink>
          <LibraryMenuButton active={activeKey === 'library'} registerRef={registerRef('library')} />
          {spotifySignedIn && (
            <SpotifyMenuButton active={activeKey === 'spotify'} registerRef={registerRef('spotify')} />
          )}
          <PrefetchNavLink
            ref={registerRef('search')}
            to={searchTarget}
            state={{ restoreScroll: true }}
            data-active={activeKey === 'search'}
            className={pillLink}
            onClick={(e) => {
              if (sameSearch) {
                e.preventDefault();
                scrollPageToTop();
                document.querySelector<HTMLInputElement>('main input[type="search"]')?.focus();
              }
            }}
          >
            <SearchIcon size={18} className={pillIcon} />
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
