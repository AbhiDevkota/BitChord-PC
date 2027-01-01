import { HeaderActions } from '@/shell/HeaderActions';
import { useUi } from '@/state/ui';
import { BackButton } from './BackButton';

/** The page title row (report §1, `.header-nav`), with a way back on sub-pages. */
export function PageHeader({ title, back = false, fallback }: { title: string; back?: boolean; fallback?: string }) {
  const bigMode = useUi((s) => s.bigMode);
  return (
    <div className={`mx-(--body-gutter) ${bigMode ? 'pt-8 sm:pt-5' : 'pt-8'}`}>
      <div className={`flex items-center gap-3 ${bigMode ? 'justify-between' : ''}`}>
        <div className="flex min-w-0 items-center gap-3">
          {back && <BackButton fallback={fallback} />}
          <h1 className={`min-w-0 type-header-emphasized ${bigMode ? 'sm:tracking-[-0.028em]' : ''}`}>{title}</h1>
        </div>
        {bigMode && (
          <div className="hidden flex-none items-center sm:flex">
            <HeaderActions />
          </div>
        )}
      </div>
    </div>
  );
}
