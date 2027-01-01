import { useLocation } from 'react-router';
import { HeaderActions } from '@/shell/HeaderActions';
import { isSettingsPath } from '@/shell/navigationMemory';
import { useUi } from '@/state/ui';
import { BackButton } from './BackButton';

/** The page title row (report §1, `.header-nav`), with a way back on sub-pages. */
export function PageHeader({ title, back = false, fallback }: { title: string; back?: boolean; fallback?: string }) {
  const bigMode = useUi((s) => s.bigMode);
  const { pathname } = useLocation();
  const showActions = bigMode && !isSettingsPath(pathname);
  return (
    <div className={`mx-(--body-gutter) ${bigMode ? 'pt-8 sm:pt-5' : 'pt-8'}`}>
      <div className={`flex items-center gap-3 ${showActions ? 'justify-between' : ''}`}>
        <div className="flex min-w-0 items-center gap-3">
          {back && <BackButton fallback={fallback} />}
          <h1 className={`min-w-0 type-header-emphasized ${bigMode ? 'sm:tracking-[-0.028em]' : ''}`}>{title}</h1>
        </div>
        {showActions && (
          <div className="hidden flex-none items-center sm:flex">
            <HeaderActions />
          </div>
        )}
      </div>
    </div>
  );
}
