/**
 * Заглушки повторяют размеры настоящих экранов, поэтому при появлении данных ничего
 * не сдвигается. Видны они только при заметном ожидании: см. skeleton-in.
 */
function Bone({ className }: { className: string }) {
  return <div className={`skeleton ${className}`} />;
}

function Loading({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <>
      <p role="status" className="sr-only">
        Загрузка
      </p>
      <div aria-hidden className={`skeleton-in ${className}`}>
        {children}
      </div>
    </>
  );
}

function Rows({ count, className = "h-12" }: { count: number; className?: string }) {
  return Array.from({ length: count }, (_, index) => (
    <div key={index} className={`flex items-center gap-3 px-3 ${className}`}>
      <Bone className="size-5.5 shrink-0 rounded-md" />
      <Bone className={`h-4 ${["w-1/2", "w-2/5", "w-3/5", "w-1/3"][index % 4]}`} />
    </div>
  ));
}

/** Первое открытие: колонка состояния и список дел. */
export function AppSkeleton() {
  return (
    <Loading className="contents">
      <div className="hidden w-76 shrink-0 flex-col gap-4 border-r border-white/5 bg-pane p-5 md:flex">
        <Bone className="h-9.5 rounded-control" />
        <div className="flex flex-col gap-1">
          {[0, 1, 2].map((index) => (
            <Bone key={index} className="h-11 rounded-control" />
          ))}
        </div>
        <Bone className="h-36 rounded-card" />
        <Bone className="h-44 rounded-card" />
      </div>
      <div className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <div className="flex flex-col gap-2 px-3.5 md:px-0">
            <Bone className="h-7 w-36" />
            <Bone className="h-4 w-28" />
          </div>
          <Bone className="h-9 rounded-control md:hidden" />
          <Bone className="h-30 rounded-card md:h-23" />
          <Bone className="h-33 rounded-card" />
          <div>
            <Rows count={6} />
          </div>
        </div>
      </div>
      <div className="hidden w-88 shrink-0 border-l border-white/5 bg-pane xl:block" />
    </Loading>
  );
}

export function ProgressSkeleton() {
  return (
    <Loading className="grid items-start gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-6">
        <div className="card flex flex-col gap-4 p-5">
          <Bone className="mx-auto h-6 w-40" />
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 35 }, (_, index) => (
              <Bone key={index} className="aspect-square rounded-control" />
            ))}
          </div>
        </div>
        <Bone className="h-72 rounded-card" />
      </div>
      <div className="flex flex-col gap-6">
        <div className="card flex flex-col gap-5 p-6">
          <Bone className="h-6 w-32" />
          <div className="grid grid-cols-2 gap-3">
            <Bone className="h-24 rounded-control" />
            <Bone className="h-24 rounded-control" />
          </div>
          <Bone className="h-4 w-3/5" />
          <Bone className="h-4 w-1/2" />
        </div>
        <div className="card flex flex-col p-5">
          <Rows count={4} className="h-14" />
        </div>
      </div>
    </Loading>
  );
}

export function SettingsSkeleton() {
  return (
    <Loading className="grid items-start gap-6 lg:grid-cols-2">
      <div className="card flex flex-col gap-5 p-6">
        <Bone className="h-6 w-28" />
        {Array.from({ length: 9 }, (_, index) => (
          <div key={index} className="flex items-center justify-between gap-4">
            <Bone className="h-4 w-2/5" />
            <Bone className="h-10 w-24 rounded-control" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-6">
        <Bone className="h-44 rounded-card" />
        <Bone className="h-56 rounded-card" />
      </div>
    </Loading>
  );
}
