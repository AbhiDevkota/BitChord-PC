import { Maximize2, Minus, Square, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { desktop } from '@/desktop';
import { useCurrentPageTint } from '@/lib/usePageTint';
import { useUi } from '@/state/ui';
import { useHomeSongPaletteActive } from './HomeSongBackdrop';

/**
 * Custom window controls for the frameless Electron desktop app.
 * - Standard mode: right-side minimize, maximize and close buttons.
 * - Big Mode (Windows/Linux): macOS-style traffic lights on the left side,
 *   aligned on the same midline as the unified floating dock pill.
 *
 * On the web (no desktop API) or on macOS (which keeps its own
 * traffic-light controls in titleBarStyle: 'hidden'), nothing
 * renders.
 */
export function WindowControls() {
  const pageTint = useCurrentPageTint();
  const homePaletteActive = useHomeSongPaletteActive();
  const bigMode = useUi((s) => s.bigMode);
  const fullScreen = useUi((s) => s.fullScreen);
  const mac = desktop?.platform === 'darwin';
  const [windowFullScreen, setWindowFullScreen] = useState(false);
  const [focused, setFocused] = useState(() => (typeof document === 'undefined' ? true : document.hasFocus()));

  useEffect(() => {
    const onFocus = () => setFocused(true);
    const onBlur = () => setFocused(false);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // macOS keeps its native traffic lights even with the title bar hidden. They sit
  // over the page, so the full-screen player (with chrome of its own) hides them
  // while it is open. Entering or leaving OS full screen is when macOS resets them,
  // so the choice is applied again then; OS full screen alone never hides them, or
  // the menu-bar reveal would have no buttons to leave it with.
  useEffect(() => {
    if (!mac || !desktop?.window) return;
    void desktop.window.state().then((s) => setWindowFullScreen(s.fullscreen));
    return desktop.window.onStateChange?.((s) => setWindowFullScreen(s.fullscreen));
  }, [mac]);
  useEffect(() => {
    if (mac) desktop?.windowControls?.setVisible?.(!fullScreen);
    // windowFullScreen is a dependency only to re-apply the choice after macOS resets it.
  }, [mac, fullScreen, windowFullScreen]);

  if (!desktop?.windowControls) return null;
  // macOS uses its native traffic lights even with titleBarStyle:'hidden'.
  if (mac) return null;

  const controls = desktop.windowControls;

  if (bigMode) {
    const dotBase =
      'group/dot relative inline-grid size-3 place-items-center rounded-full border border-black/15 shadow-[inset_0_0.5px_0_rgb(255_255_255/0.35)] transition-[background-color,transform,filter] duration-150 active:brightness-90';
    const inactiveDot = 'bg-[color-mix(in_srgb,var(--systemPrimary)_22%,transparent)] border-transparent shadow-none';
    const glyph =
      'text-black/75 opacity-0 transition-opacity duration-100 group-hover/lights:opacity-100 group-focus-within/lights:opacity-100';

    return (
      <div
        className="group/lights fixed top-[12px] left-[16px] z-[calc(var(--z-web-chrome)+2)] hidden items-center gap-2 sm:flex"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        aria-label="Window controls"
      >
        <button
          type="button"
          className={`${dotBase} ${focused ? 'bg-[#ff5f57]' : `${inactiveDot} group-hover/lights:bg-[#ff5f57] group-hover/lights:border-black/15`}`}
          onClick={() => controls.close()}
          aria-label="Close"
        >
          <X size={8} strokeWidth={2.8} className={glyph} />
        </button>
        <button
          type="button"
          className={`${dotBase} ${focused ? 'bg-[#febc2e]' : `${inactiveDot} group-hover/lights:bg-[#febc2e] group-hover/lights:border-black/15`}`}
          onClick={() => controls.minimize()}
          aria-label="Minimize"
        >
          <Minus size={8} strokeWidth={2.8} className={glyph} />
        </button>
        <button
          type="button"
          className={`${dotBase} ${focused ? 'bg-[#28c840]' : `${inactiveDot} group-hover/lights:bg-[#28c840] group-hover/lights:border-black/15`}`}
          onClick={() => controls.maximize()}
          aria-label="Maximize"
        >
          <Maximize2 size={7.5} strokeWidth={2.6} className={glyph} />
        </button>
      </div>
    );
  }

  const btn =
    'inline-grid size-11 place-items-center text-secondary transition-colors duration-150 hover:text-primary hover:bg-quinary';

  return (
    <div
      className="fixed top-0 right-0 z-[calc(var(--z-web-chrome)+2)] flex"
      data-tint={pageTint ? (pageTint.dark ? 'dark' : 'light') : homePaletteActive ? 'dark' : undefined}
      style={
        {
          WebkitAppRegion: 'no-drag',
          ...(pageTint ? { '--page-tint': pageTint.background } : homePaletteActive ? { '--page-tint': '#121212' } : {}),
        } as React.CSSProperties
      }
    >
      <button className={btn} onClick={() => controls.minimize()} aria-label="Minimize">
        <Minus size={15} strokeWidth={1.6} />
      </button>
      <button className={btn} onClick={() => controls.maximize()} aria-label="Maximize">
        <Square size={12.5} strokeWidth={1.6} />
      </button>
      <button
        className="inline-grid size-11 place-items-center text-secondary transition-colors duration-150 hover:bg-red hover:text-white"
        onClick={() => controls.close()}
        aria-label="Close"
      >
        <X size={15} strokeWidth={1.6} />
      </button>
    </div>
  );
}
