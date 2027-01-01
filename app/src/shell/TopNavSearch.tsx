import { Search, X } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import { SearchIcon } from '@/components/icons/NavIcons';
import { Artwork } from '@/components/music/Artwork';
import { hrefFor } from '@/components/music/links';
import { playTrack, toTrack } from '@/components/music/play';
import { TrackMenu } from '@/components/music/TrackMenu';
import { useSuggestions } from '@/data/music/queries';
import type { MusicItem } from '@/data/music/types';

type Option = { kind: 'query'; text: string; typed: string; rest: string } | { kind: 'item'; item: MusicItem };

const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties;

function kindLabel(kind: MusicItem['kind']): string {
  return {
    song: 'Song',
    video: 'Video',
    album: 'Album',
    playlist: 'Playlist',
    'spotify-playlist': 'Spotify Playlist',
    artist: 'Artist',
    episode: 'Episode',
    podcast: 'Podcast',
    unknown: '',
  }[kind];
}

/**
 * Big Mode inline Search control inside the floating nav bar:
 * looks like a normal Search nav item at rest, smoothly expands on hover/focus
 * into a live search input with a portaled frosted-glass suggestions dropdown.
 */
export function TopNavSearch({
  active,
  registerRef,
  onNavigateStart,
}: {
  active: boolean;
  registerRef: (el: HTMLElement | null) => void;
  onNavigateStart?: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLUListElement>(null);
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuOpen = useRef(false);
  const listId = useId();

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [value, setValue] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [rect, setRect] = useState<{ left: number; top: number; width: number } | null>(null);

  // Sync the inline field on /search?q=..., and collapse it when switching to another tab.
  useEffect(() => {
    if (location.pathname === '/search') {
      const q = new URLSearchParams(location.search).get('q') ?? '';
      if (q) setValue(q);
    } else {
      if (collapseTimer.current) clearTimeout(collapseTimer.current);
      setValue('');
      setFocused(false);
      setHovered(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
    }
  }, [location.pathname, location.search]);

  const expanded = hovered || focused || value.trim().length > 0;
  const suggestions = useSuggestions(focused || value.trim().length > 0 ? value : '');
  const options: Option[] = [
    ...(suggestions.data?.queries ?? []).map((q) => ({ kind: 'query' as const, ...q })),
    ...(suggestions.data?.items ?? []).map((item) => ({ kind: 'item' as const, item })),
  ];
  const showDropdown = (focused || menuOpen.current) && value.trim().length > 0 && options.length > 0;

  useEffect(() => {
    return () => {
      if (collapseTimer.current) clearTimeout(collapseTimer.current);
    };
  }, []);

  // Measure the expanded bar to position the portaled glass dropdown cleanly underneath.
  useLayoutEffect(() => {
    if (!showDropdown) return;
    const sync = () => {
      const el = wrapperRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setRect({ left: r.left, top: r.bottom + 10, width: Math.max(320, r.width) });
    };
    sync();
    window.addEventListener('resize', sync);
    const ro = new ResizeObserver(sync);
    if (wrapperRef.current) ro.observe(wrapperRef.current);
    return () => {
      window.removeEventListener('resize', sync);
      ro.disconnect();
    };
  }, [showDropdown, expanded]);

  const onMenuOpenChange = useCallback((isOpen: boolean) => {
    const wasOpen = menuOpen.current;
    menuOpen.current = isOpen;
    if (!isOpen && wasOpen) {
      setFocused(false);
    }
  }, []);

  const submitQuery = (raw: string) => {
    const q = raw.trim();
    if (!q) {
      onNavigateStart?.();
      navigate('/search', { state: { restoreScroll: true } });
      return;
    }
    onNavigateStart?.();
    setFocused(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    navigate(`/search?q=${encodeURIComponent(q)}`, { state: { restoreScroll: true } });
  };

  const pick = (option: Option | undefined) => {
    if (menuOpen.current) return;
    setFocused(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    if (!option) {
      submitQuery(value);
      return;
    }
    if (option.kind === 'query') {
      setValue(option.text);
      submitQuery(option.text);
      return;
    }
    const href = hrefFor(option.item);
    if (href) navigate(href);
    else playTrack(option.item);
  };

  const handleMouseEnter = () => {
    if (collapseTimer.current) clearTimeout(collapseTimer.current);
    setHovered(true);
  };

  const handleMouseLeave = () => {
    if (collapseTimer.current) clearTimeout(collapseTimer.current);
    collapseTimer.current = setTimeout(() => {
      if (!menuOpen.current) setHovered(false);
    }, 180);
  };

  return (
    <>
      <div
        ref={(el) => {
          wrapperRef.current = el;
          registerRef(el);
        }}
        style={{
          ...noDrag,
          width: expanded ? 220 : 112,
          transition: 'width 320ms var(--spring-soft, cubic-bezier(0.22, 1, 0.36, 1)), background-color 220ms ease, box-shadow 220ms ease',
        }}
        data-active={active}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={() => inputRef.current?.focus()}
        className={`group relative z-1 inline-flex h-10 flex-none items-center overflow-hidden rounded-pill text-secondary transition-colors duration-200 hover:text-primary data-[active=true]:font-semibold data-[active=true]:text-[color-mix(in_srgb,var(--systemPrimary)_88%,transparent)] ${
          expanded
            ? active
              ? 'px-3'
              : 'h-9! self-center bg-quinary px-3 shadow-[inset_0_0_0_0.75px_var(--systemQuaternary)] [backdrop-filter:blur(16px)]'
            : 'px-[13px]'
        }`}
      >
        <SearchIcon
          size={expanded ? 16 : 20}
          className={`inline-grid flex-none place-items-center opacity-80 transition-[opacity,color,width,height] duration-200 [color:var(--artist-icon,currentColor)] group-hover:opacity-100 group-data-[active=true]:opacity-90 ${
            expanded ? 'size-4' : 'size-5'
          }`}
        />

        <form
          role="search"
          className="relative ml-2 flex min-w-0 flex-1 items-center"
          onSubmit={(e) => {
            e.preventDefault();
            pick(activeIndex >= 0 ? options[activeIndex] : undefined);
          }}
        >
          <input
            ref={inputRef}
            type="text"
            inputMode="search"
            value={value}
            placeholder={expanded ? 'Search music…' : 'Search'}
            aria-label="Search"
            role="combobox"
            aria-expanded={showDropdown}
            aria-controls={listId}
            aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            autoComplete="off"
            spellCheck={false}
            onFocus={() => {
              if (collapseTimer.current) clearTimeout(collapseTimer.current);
              setFocused(true);
            }}
            onBlur={() => {
              setTimeout(() => {
                if (!menuOpen.current && !dropdownRef.current?.contains(document.activeElement)) {
                  setFocused(false);
                }
              }, 140);
            }}
            onChange={(e) => {
              setValue(e.target.value);
              setFocused(true);
              setActiveIndex(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(i + 1, options.length - 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(i - 1, -1));
              } else if (e.key === 'Escape') {
                setValue('');
                setFocused(false);
                setHovered(false);
                inputRef.current?.blur();
              }
            }}
            className={`m-0 w-full min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-primary shadow-none outline-none focus:outline-none focus-visible:outline-none placeholder:text-secondary ${
              expanded
                ? 'type-body font-normal placeholder:text-tertiary'
                : 'text-[16px] leading-[20px] font-medium tracking-[-0.008em] group-data-[active=true]:font-semibold group-data-[active=true]:placeholder:text-[color-mix(in_srgb,var(--systemPrimary)_88%,transparent)]'
            }`}
          />
          {value && expanded && (
            <button
              type="button"
              aria-label="Clear search"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                setValue('');
                setActiveIndex(-1);
                inputRef.current?.focus();
              }}
              className="ml-1 inline-grid size-[18px] flex-none place-items-center rounded-full bg-[color-mix(in_srgb,var(--systemPrimary)_22%,transparent)] text-primary transition-colors hover:bg-[color-mix(in_srgb,var(--systemPrimary)_34%,transparent)]"
            >
              <X size={11} strokeWidth={2.8} />
            </button>
          )}
        </form>
      </div>

      {showDropdown &&
        rect &&
        createPortal(
          <ul
            ref={dropdownRef}
            id={listId}
            role="listbox"
            style={{
              left: Math.min(rect.left, Math.max(12, window.innerWidth - rect.width - 12)),
              top: rect.top,
              width: rect.width,
            }}
            className="fixed z-(--z-contextual-menus) max-h-[min(560px,68vh)] overflow-y-auto rounded-[18px] border-[0.5px] border-vibrant-divider bg-(--menuMaterialBackground) p-1.5 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.28),0_16px_44px_var(--glassMaterialShadowColor)] [backdrop-filter:saturate(2.2)_blur(32px)]"
          >
            {options.map((option, i) => {
              const item = option.kind === 'item' ? option.item : null;
              const playable = item !== null && (item.kind === 'song' || item.kind === 'video');
              const isSelected = i === activeIndex;
              return (
                <li
                  key={option.kind === 'query' ? `q-${option.text}` : `i-${option.item.id}`}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  data-active={isSelected || undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => pick(option)}
                  className={`group/option flex cursor-pointer items-center gap-2.5 rounded-[11px] px-2.5 py-1.5 transition-colors duration-100 data-active:bg-quinary ${
                    option.kind === 'query' ? 'text-secondary' : 'text-primary'
                  }`}
                >
                  {option.kind === 'query' ? (
                    <>
                      <Search size={14} strokeWidth={2.2} className="flex-none opacity-75" aria-hidden="true" />
                      <span className="min-w-0 truncate type-body">
                        <span className="text-primary">{option.typed}</span>
                        <span>{option.rest}</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="w-10 flex-none">
                        <Artwork
                          src={option.item.thumbnail}
                          displayWidth={80}
                          aspect={option.item.wide ? 16 / 9 : 1}
                          radius={option.item.kind === 'artist' ? '50%' : 'var(--radius-artwork-small)'}
                        />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate type-body font-medium text-primary">{option.item.title}</span>
                        <span className="truncate type-callout text-secondary">
                          {option.item.subtitle || kindLabel(option.item.kind)}
                        </span>
                      </div>
                      {playable && item && (
                        <TrackMenu
                          track={toTrack(item)}
                          onOpenChange={onMenuOpenChange}
                          className="grid size-7 flex-none place-items-center rounded-full text-secondary opacity-0 transition-opacity duration-100 ease-in group-hover/option:opacity-100 focus-visible:opacity-100 hover:bg-quaternary hover:text-primary data-open:opacity-100"
                        />
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
}
