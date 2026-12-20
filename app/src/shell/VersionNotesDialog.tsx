import { useEffect, useState } from 'react';
import { Dialog, DialogButton } from '@/components/Dialog';
import { desktop } from '@/desktop';
import { ReleaseNotes } from './ReleaseNotes';

/** Shown when the release notes carry no image of their own. */
const FALLBACK_BANNER = 'https://raw.githubusercontent.com/kushagrasinghx/BitChord/main/Banner.png';

const IMAGE_MARKDOWN = /!\[[^\]]*\]\(\s*<?(https?:\/\/[^)\s>]+)>?[^)]*\)/i;
const IMAGE_HTML = /<img[^>]+src=["'](https?:\/\/[^"']+)["'][^>]*>/i;

/** The first image a release body embeds (its banner), and the body without it. */
export function firstImage(markdown: string): { url: string; without: string } | null {
  const match = IMAGE_MARKDOWN.exec(markdown) ?? IMAGE_HTML.exec(markdown);
  if (!match || match.index === undefined) return null;
  const url = match[1];
  if (!url) return null;
  return { url, without: markdown.slice(0, match.index) + markdown.slice(match.index + match[0].length) };
}

interface VersionNotes {
  version: string;
  notes: string | null;
  releaseUrl: string | null;
}

/**
 * "What's new" for the running version, opened from its number in Settings'
 * footer: the GitHub release notes for this exact version, read by the
 * desktop's main process (desktop/src/updates.ts), under the release's own
 * banner image (or BitChord's when the notes have none).
 */
export function VersionNotesDialog({ version, onClose }: { version: string; onClose: () => void }) {
  const [state, setState] = useState<{ loading: boolean; notes: VersionNotes | null }>({ loading: true, notes: null });
  const [failedBanner, setFailedBanner] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const ask = desktop?.updates?.notes?.() ?? Promise.resolve(null);
    void ask
      .then((notes) => alive && setState({ loading: false, notes }))
      .catch(() => alive && setState({ loading: false, notes: null }));
    return () => {
      alive = false;
    };
  }, []);

  const embedded = state.notes?.notes ? firstImage(state.notes.notes) : null;
  // The release's own banner, then the fallback if it has none (or fails to load).
  const banner =
    embedded && failedBanner !== embedded.url
      ? embedded.url
      : failedBanner !== FALLBACK_BANNER
        ? FALLBACK_BANNER
        : null;

  const openRelease = () => {
    const url = state.notes?.releaseUrl;
    if (url && desktop?.openExternal) desktop.openExternal(url);
    else void desktop?.updates?.openRelease();
  };

  return (
    <Dialog
      title={`BitChord ${version}`}
      description={
        state.loading
          ? 'Looking up what changed in this version…'
          : state.notes?.notes
            ? 'What’s new in this version.'
            : 'No release notes found for this version.'
      }
      onClose={onClose}
      actions={
        <>
          <DialogButton onClick={openRelease}>Open on GitHub</DialogButton>
          <DialogButton tone="primary" autoFocus onClick={onClose}>
            Done
          </DialogButton>
        </>
      }
    >
      {banner && (
        <img
          src={banner}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full rounded-[10px] object-cover"
          onError={() => setFailedBanner(banner)}
        />
      )}
      {state.notes?.notes && (
        <div className="max-h-[280px] overflow-y-auto overscroll-contain pe-1">
          <ReleaseNotes markdown={embedded?.without ?? state.notes.notes} />
        </div>
      )}
    </Dialog>
  );
}
