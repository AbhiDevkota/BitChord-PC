import { ChevronDown, CircleArrowDown, ListMusic, Settings } from 'lucide-react';
import { useCallback, useState, type CSSProperties, type MouseEvent } from 'react';
import { MdOutlineExtension } from 'react-icons/md';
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
import { useExtensionUpdate } from '@/extension/useExtensionUpdate';
import { useSpotifySignedIn } from '@/extension/useSpotifyAuth';
import { usePlayer } from '@/state/player';
import { AccountButton } from './AccountButton';
import {
  getLastNonSettingsHref,
  getLastSearchHref,
  isSettingsPath,
  scrollPageToTop,
} from './navigationMemory';
import { openUpdateDialog, useSoftwareUpdate } from './softwareUpdate';

const MAC_TRAFFIC_LIGHTS = desktop?.platform === 'darwin';
const HAS_WIN_CONTROLS = Boolean(desktop?.windowControls) && !MAC_TRAFFIC_LIGHTS;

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

const pillLink =
  'group relative inline-flex h-[36px] items-center gap-1.5 rounded-pill px-4 type-[500_13.5px/16px] tracking-[-0.005em] text-secondary transition-[background-color,color,box-shadow] duration-180 hover:bg-[color-mix(in_srgb,var(--systemPrimary)_8%,transparent)] hover:text-primary aria-[current=page]:bg-[color-mix(in_srgb,var(--systemPrimary)_16%,transparent)] aria-[current=page]:font-semibold aria-[current=page]:text-primary aria-[current=page]:shadow-[inset_0_0.5px_0_rgb(255_255_255/0.2)]';

const pillActive =
  'bg-[color-mix(in_srgb,var(--systemPrimary)_16%,transparent)] font-semibold text-primary shadow-[inset_0_0.5px_0_rgb(255_255_255/0.2)]';

const pillIcon =
  'inline-grid size-[17px] flex-none place-items-center transition-colors duration-200 [color:var(--artist-icon,currentColor)] opacity-85 group-hover:opacity-100 group-aria-[current=page]:opacity-100 group-aria-[current=page]:[color:var(--artist-icon,var(--keyColor))]';

const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties;

function LibraryMenuButton() {
  const location = useLocation();
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const playlists = useLibraryPlaylists();
  const activeSource = usePlayer((s) => (s.nowPlaying ? (s.queue[s.index]?.source ?? null) : null));
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = useCallback(() => setAnchor(null), []);

  const isActive =
    location.pathname.startsWith('/library') ||
    location.pathname.startsWith('/downloads') ||
    location.pathname.startsWith('/playlist/');

  return (
    <>
      <button
        type="button"
        style={noDrag}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        className={`${pillLink} ${isActive ? pillActive : ''}`}
      >
        <AllPlaylistsIcon
          size={17}
          className={isActive ? 'inline-grid size-[17px] flex-none place-items-center opacity-100 [color:var(--artist-icon,var(--keyColor))]' : pillIcon}
        />
        <span>Library</span>
        <ChevronDown size={13} strokeWidth={2.2} className={`opacity-70 transition-transform duration-150 ${anchor ? 'rotate-180' : ''}`} />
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

function SpotifyMenuButton() {
  const location = useLocation();
  const navigate = useNavigate();
  const playlists = useSpotifyPlaylists();
  const activeSource = usePlayer((s) => (s.nowPlaying ? (s.queue[s.index]?.source ?? null) : null));
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = useCallback(() => setAnchor(null), []);

  const isActive = location.pathname.startsWith('/spotify');

  return (
    <>
      <button
        type="button"
        style={noDrag}
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        className={`${pillLink} ${isActive ? pillActive : ''}`}
      >
        <span>Spotify</span>
        <ChevronDown size={13} strokeWidth={2.2} className={`opacity-70 transition-transform duration-150 ${anchor ? 'rotate-180' : ''}`} />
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

/** Big Mode top navigation bar (replaces the left sidebar on `sm:` and wider). */
export function TopNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const update = useExtensionUpdate();
  const softwareUpdate = useSoftwareUpdate();
  const spotifySignedIn = useSpotifySignedIn();
  const inSettings = isSettingsPath(location.pathname);

  const searchTarget = location.pathname !== '/search' ? getLastSearchHref() : '/search';
  const sameSearch = `${location.pathname}${location.search}` === searchTarget;

  const onNavClick = (to: string, e: MouseEvent<HTMLAnchorElement>) => {
    if (location.pathname === to) {
      e.preventDefault();
      scrollPageToTop();
    }
  };

  return (
    <header
      aria-label="Main"
      className={`pointer-events-none isolate absolute inset-x-0 top-0 z-(--z-web-chrome) hidden h-(--top-nav-height) items-center justify-between gap-4 sm:flex ${
        MAC_TRAFFIC_LIGHTS ? 'pl-[86px] pr-6' : HAS_WIN_CONTROLS ? 'pl-6 pr-[144px]' : 'px-6'
      }`}
    >
      {/* Invisible frameless drag strip kept clear of the right-side Windows/Linux window controls. */}
      {config.desktop && (
        <div
          aria-hidden="true"
          className={`pointer-events-auto absolute inset-y-0 left-0 -z-1 ${HAS_WIN_CONTROLS ? 'right-[132px]' : 'right-0'}`}
          style={{ WebkitAppRegion: 'drag' } as CSSProperties}
        />
      )}

      {/* Left: BitChord logo mark only */}
      <div className="pointer-events-auto flex min-w-0 flex-1 items-center" style={noDrag}>
        <PrefetchLink
          to="/home"
          state={{ restoreScroll: true }}
          className="inline-grid size-10 place-items-center rounded-full opacity-95 transition-[opacity,transform] duration-150 hover:scale-105 hover:opacity-100"
          aria-label="BitChord, Home"
          onClick={(e) => onNavClick('/home', e)}
        >
          <LogoMark size={26} className="transition-colors duration-200 [color:var(--artist-icon,var(--systemPrimary))]" />
        </PrefetchLink>
      </div>

      {/* Center: Floating TV-style glass navigation capsule */}
      <nav
        aria-label="Primary"
        style={noDrag}
        className="pointer-events-auto glass-pill relative flex flex-none items-center gap-0.5 rounded-pill p-1 shadow-[0_8px_28px_rgb(0_0_0/0.26)]!"
      >
        <PrefetchNavLink
          to="/home"
          state={{ restoreScroll: true }}
          className={pillLink}
          onClick={(e) => onNavClick('/home', e)}
        >
          <HomeIcon size={17} className={pillIcon} />
          <span>Home</span>
        </PrefetchNavLink>
        <PrefetchNavLink
          to="/new"
          state={{ restoreScroll: true }}
          className={pillLink}
          onClick={(e) => onNavClick('/new', e)}
        >
          <NewIcon size={17} className={pillIcon} />
          <span>New</span>
        </PrefetchNavLink>
        <LibraryMenuButton />
        {spotifySignedIn && <SpotifyMenuButton />}
        <PrefetchNavLink
          to={searchTarget}
          state={{ restoreScroll: true }}
          className={pillLink}
          onClick={(e) => {
            if (sameSearch) {
              e.preventDefault();
              scrollPageToTop();
              document.querySelector<HTMLInputElement>('main input[type="search"]')?.focus();
            }
          }}
        >
          <SearchIcon size={17} className={pillIcon} />
          <span className="max-md:hidden">Search</span>
        </PrefetchNavLink>
      </nav>

      {/* Right: Floating glass capsule for Updates, Extension, Account, Settings */}
      <div className="flex min-w-0 flex-1 items-center justify-end">
        <div
          style={noDrag}
          className="pointer-events-auto glass-pill relative flex flex-none items-center gap-1 rounded-pill p-1 shadow-[0_8px_28px_rgb(0_0_0/0.26)]!"
        >
          {config.desktop && softwareUpdate?.available && (
            <button
              type="button"
              onClick={openUpdateDialog}
              title={`BitChord ${softwareUpdate.available.version} is available`}
              className="inline-flex h-8 flex-none items-center gap-1.5 rounded-pill bg-key/90 px-3 type-callout-emphasized text-white transition-[filter] duration-150 hover:brightness-110"
            >
              <CircleArrowDown size={15} />
              <span className="max-lg:hidden">
                {softwareUpdate.download.state === 'ready'
                  ? 'Install'
                  : softwareUpdate.download.state === 'downloading'
                    ? 'Updating…'
                    : softwareUpdate.available.version}
              </span>
            </button>
          )}

          {!config.desktop && (
            <PrefetchNavLink
              to="/extension"
              aria-label="BitChord Extension"
              title={update.state === 'available' ? `Update available (${update.latest.version})` : 'BitChord Extension'}
              className="relative grid size-8 flex-none place-items-center rounded-full text-secondary transition-colors duration-150 hover:bg-quinary hover:text-primary aria-[current=page]:bg-quinary aria-[current=page]:text-primary"
            >
              <MdOutlineExtension size={18} />
              {update.state === 'available' && (
                <span className="absolute top-1 right-1 size-2 rounded-full bg-key" aria-hidden="true" />
              )}
            </PrefetchNavLink>
          )}

          <AccountButton compact />

          <PrefetchNavLink
            to="/settings"
            className="grid size-8 flex-none place-items-center rounded-full text-secondary transition-colors duration-150 hover:bg-quinary hover:text-primary aria-[current=page]:bg-quinary aria-[current=page]:text-primary"
            aria-label={inSettings ? 'Close Settings' : 'Settings'}
            title={inSettings ? 'Back to previous page' : 'Settings'}
            onClick={(e) => {
              if (inSettings) {
                e.preventDefault();
                navigate(getLastNonSettingsHref(), { state: { restoreScroll: true } });
              }
            }}
          >
            <Settings size={17} strokeWidth={1.9} className="transition-colors duration-200 [color:var(--artist-icon,currentColor)]" />
          </PrefetchNavLink>
        </div>
      </div>
    </header>
  );
}
