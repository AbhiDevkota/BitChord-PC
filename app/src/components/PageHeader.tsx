import { useUi } from '@/state/ui';
import { BackButton } from './BackButton';

/** The page title row (report §1, `.header-nav`), with a way back on sub-pages. */
export function PageHeader({
  title,
  back = false,
  fallback,
  hideOnBigMode = false,
}: {
  title: string;
  back?: boolean;
  fallback?: string;
  hideOnBigMode?: boolean;
}) {
  const bigMode = useUi((s) => s.bigMode);
  if (bigMode && hideOnBigMode) {
    return (
      <>
        <h1 className="sr-only">{title}</h1>
        <div className="mx-(--body-gutter) pt-8 sm:hidden">
          <div className="flex items-center gap-3">
            {back && <BackButton fallback={fallback} />}
            <span className="min-w-0 type-header-emphasized" aria-hidden="true">
              {title}
            </span>
          </div>
        </div>
      </>
    );
  }
  return (
    <div className={`mx-(--body-gutter) ${bigMode ? 'pt-8 sm:pt-5' : 'pt-8'}`}>
      <div className="flex items-center gap-3">
        {back && <BackButton fallback={fallback} />}
        <h1 className={`min-w-0 type-header-emphasized ${bigMode ? 'sm:tracking-[-0.028em]' : ''}`}>{title}</h1>
      </div>
    </div>
  );
}
