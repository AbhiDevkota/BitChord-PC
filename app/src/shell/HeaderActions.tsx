import { AlertCircle, ArrowDown, Check, CircleArrowDown } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { MdOutlineExtension } from 'react-icons/md';
import { useLocation, useNavigate } from 'react-router';
import { PrefetchNavLink } from '@/components/PrefetchLink';
import { config } from '@/config';
import { useExtensionUpdate } from '@/extension/useExtensionUpdate';
import { collectionDownloadProgress, useDownloads } from '@/playback/download';
import { AccountButton } from './AccountButton';
import { openUpdateDialog, useSoftwareUpdate } from './softwareUpdate';

interface DownloadBadgeSnapshot {
  visible: boolean;
  busy: boolean;
  failed: number;
  fraction: number;
}

// Lightweight session tracker mirroring Android's DownloadSession:
// stays visible while downloading and after finishing/failing until the user visits /downloads.
let clock = 0;
let seenAt = 0;
let settledAt = 0;
let prevBusy = false;
let batchIds = new Set<string>();
let seenFailedIds = new Set<string>();
let badgeSnapshot: DownloadBadgeSnapshot = { visible: false, busy: false, failed: 0, fraction: 0 };
const badgeListeners = new Set<() => void>();
let badgeSubscribed = false;

function computeDownloadBadge(): DownloadBadgeSnapshot {
  const { active, failed, collections, downloaded } = useDownloads.getState();
  const activeIds = Object.keys(active);
  const failedIds = Object.keys(failed);
  const busy = activeIds.length > 0;
  const hasUnseenFailure = failedIds.some((id) => !seenFailedIds.has(id));

  for (const id of activeIds) batchIds.add(id);
  for (const batch of Object.values(collections)) {
    for (const id of batch.trackIds) batchIds.add(id);
  }
  for (const id of seenFailedIds) {
    if (!(id in failed)) seenFailedIds.delete(id);
  }

  if (prevBusy && !busy && batchIds.size > 0) {
    settledAt = ++clock;
  } else if (!busy && hasUnseenFailure && seenAt >= settledAt) {
    settledAt = ++clock;
  }
  prevBusy = busy;

  const failedCount = failedIds.length;
  const visible = busy || (batchIds.size > 0 && seenAt < settledAt) || (hasUnseenFailure && seenAt < settledAt);

  let fraction = 0;
  if (busy) {
    const activeBatches = Object.values(collections).filter((b) => b.total > 0);
    if (activeBatches.length > 0 && activeIds.every((id) => activeBatches.some((b) => b.trackIds.includes(id)))) {
      const sum = activeBatches.reduce((acc, b) => acc + collectionDownloadProgress(b, active), 0);
      fraction = sum / activeBatches.length;
    } else if (batchIds.size > 0) {
      let total = 0;
      for (const id of batchIds) {
        if (id in active) total += active[id]!;
        else if (id in downloaded || id in failed) total += 1;
      }
      fraction = total / batchIds.size;
    } else {
      const sum = activeIds.reduce((acc, id) => acc + (active[id] ?? 0), 0);
      fraction = sum / activeIds.length;
    }
  } else if (batchIds.size > 0) {
    fraction = 1;
  }

  return {
    visible,
    busy,
    failed: failedCount,
    fraction: Math.max(0, Math.min(1, fraction)),
  };
}

function emitBadge() {
  const next = computeDownloadBadge();
  if (
    next.visible === badgeSnapshot.visible &&
    next.busy === badgeSnapshot.busy &&
    next.failed === badgeSnapshot.failed &&
    Math.abs(next.fraction - badgeSnapshot.fraction) < 0.005
  ) {
    return;
  }
  badgeSnapshot = next;
  for (const listener of badgeListeners) listener();
}

function markDownloadsSeen() {
  seenAt = ++clock;
  const { active, failed } = useDownloads.getState();
  for (const id of Object.keys(failed)) seenFailedIds.add(id);
  if (Object.keys(active).length === 0) {
    batchIds = new Set();
  }
  emitBadge();
}

function subscribeDownloadBadge(listener: () => void): () => void {
  if (!badgeSubscribed) {
    badgeSubscribed = true;
    badgeSnapshot = computeDownloadBadge();
    useDownloads.subscribe(emitBadge);
  }
  badgeListeners.add(listener);
  return () => badgeListeners.delete(listener);
}

function useDownloadBadge(): DownloadBadgeSnapshot {
  return useSyncExternalStore(subscribeDownloadBadge, () => badgeSnapshot, () => badgeSnapshot);
}

/** Circular batch progress ring with a bare arrow inside, matching Android's TopBarDownloadButton. */
function HeaderDownloadRing({ fraction }: { fraction: number }) {
  const r = 10;
  const c = 2 * Math.PI * r;
  const progress = Math.max(0.04, Math.min(1, fraction));
  const dashOffset = c * (1 - progress);
  return (
    <span className="relative inline-grid size-6 place-items-center" aria-hidden="true">
      <svg width={24} height={24} viewBox="0 0 24 24" fill="none" className="absolute inset-0 m-auto">
        <circle cx="12" cy="12" r={r} stroke="currentColor" strokeOpacity={0.22} strokeWidth={2} />
        <circle
          cx="12"
          cy="12"
          r={r}
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 12 12)"
          className="transition-[stroke-dashoffset] duration-300 ease-out"
        />
      </svg>
      <ArrowDown size={12} strokeWidth={2.6} />
    </span>
  );
}

function HeaderDownloadButton() {
  const location = useLocation();
  const navigate = useNavigate();
  const badge = useDownloadBadge();
  const onDownloadsPage = location.pathname === '/downloads';

  useEffect(() => {
    if (onDownloadsPage) markDownloadsSeen();
  }, [onDownloadsPage]);

  if (onDownloadsPage || !badge.visible) return null;

  const isFailed = !badge.busy && badge.failed > 0;
  const title = badge.busy
    ? `Downloading (${Math.round(badge.fraction * 100)}%)`
    : isFailed
      ? `${badge.failed} download${badge.failed === 1 ? '' : 's'} failed`
      : 'Downloads finished';

  return (
    <button
      type="button"
      onClick={() => {
        markDownloadsSeen();
        navigate('/downloads', { state: { restoreScroll: true } });
      }}
      title={title}
      aria-label={title}
      className={`inline-grid size-9 flex-none place-items-center rounded-full transition-[background-color,transform,color] duration-150 hover:bg-quinary active:scale-95 ${
        isFailed ? 'text-destructive' : 'text-key'
      }`}
    >
      {badge.busy ? (
        <HeaderDownloadRing fraction={badge.fraction} />
      ) : isFailed ? (
        <AlertCircle size={17} strokeWidth={2.1} aria-hidden="true" />
      ) : (
        <Check size={17} strokeWidth={2.4} aria-hidden="true" />
      )}
    </button>
  );
}

/** Action items rendered inside the shared glass capsule (download ring, update pill, extension dot, avatar). */
export function HeaderActionItems() {
  const update = useExtensionUpdate();
  const softwareUpdate = useSoftwareUpdate();
  const hasUpdateButton = config.desktop && Boolean(softwareUpdate?.available);

  return (
    <>
      <HeaderDownloadButton />

      {hasUpdateButton && softwareUpdate?.available && (
        <button
          type="button"
          onClick={openUpdateDialog}
          title={`BitChord ${softwareUpdate.available.version} is available`}
          aria-label={`BitChord ${softwareUpdate.available.version} is available`}
          className="inline-flex h-9 flex-none items-center gap-1.5 rounded-pill border border-white/10 bg-[color-mix(in_srgb,var(--systemPrimary)_14%,transparent)] px-3.5 text-[13px] font-semibold leading-none text-[color-mix(in_srgb,var(--systemPrimary)_88%,transparent)] shadow-[inset_0_0.5px_0_rgb(255_255_255/0.3),0_2px_12px_rgb(0_0_0/0.2)] transition-[background-color,color,transform] duration-150 hover:bg-[color-mix(in_srgb,var(--systemPrimary)_20%,transparent)] hover:text-primary active:scale-95"
        >
          <CircleArrowDown size={16} />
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
          className="relative grid size-9 flex-none place-items-center rounded-full text-secondary transition-colors duration-150 hover:bg-quinary hover:text-primary aria-[current=page]:bg-quinary aria-[current=page]:text-primary"
        >
          <MdOutlineExtension size={19} />
          {update.state === 'available' && (
            <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-key" aria-hidden="true" />
          )}
        </PrefetchNavLink>
      )}

      <AccountButton avatarOnly />
    </>
  );
}

/**
 * Standalone liquid-glass pill wrapping HeaderActionItems.
 */
export function HeaderActions({ scrolled = false }: { scrolled?: boolean } = {}) {
  return (
    <div
      className={`glass-pill relative flex h-[50px] flex-none items-center gap-1.5 rounded-pill p-1.5 transition-[background-color,box-shadow,transform] duration-250 ${
        scrolled
          ? 'bg-[color-mix(in_srgb,var(--glassMaterialBackground)_92%,var(--pageBG))]! shadow-[inset_0_0.5px_0_rgb(255_255_255/0.26),0_14px_38px_rgb(0_0_0/0.34)]!'
          : 'shadow-[inset_0_0.5px_0_rgb(255_255_255/0.2),0_8px_28px_rgb(0_0_0/0.22)]!'
      }`}
    >
      <HeaderActionItems />
    </div>
  );
}
