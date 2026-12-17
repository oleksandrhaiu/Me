"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isTaskPath } from "./task-paths";

/**
 * Заглушки повторяют размеры настоящих экранов, поэтому при появлении данных ничего
 * не сдвигается. Видны они только при заметном ожидании: см. skeleton-in.
 */
function Bone({ className }: { className: string }) {
  return <div className={`skeleton ${className}`} />;
}

function Loading({ className, children }: { className: string; children: ReactNode }) {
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
  if (!isTaskPath(usePathname())) {
    return (
      <div className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto flex max-w-5xl flex-col gap-6">
          <Bone className="h-8 w-40" />
          <Bone className="h-72 rounded-card" />
        </div>
      </div>
    );
  }
  return (
    <Loading className="contents">
      <div className="hidden w-72 shrink-0 flex-col gap-4 border-r border-white/5 bg-pane p-5 md:flex">
        <div className="flex flex-col gap-1">
          {[0, 1, 2, 3, 4].map((index) => (
            <Bone key={index} className="h-11 rounded-control" />
          ))}
        </div>
      </div>
      <div className="min-w-0 flex-1 p-4 md:p-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <div className="flex flex-col gap-2 px-3.5 md:px-0">
            <Bone className="h-7 w-36" />
            <Bone className="h-4 w-28" />
          </div>
          <Bone className="h-9 rounded-control md:hidden" />
          <Bone className="h-14.5 rounded-card" />
          <Bone className="h-48 rounded-card" />
          <div>
            <Rows count={6} />
          </div>
        </div>
      </div>
    </Loading>
  );
}

export function ProgressSkeleton() {
  return (
    <Loading className="flex flex-col gap-9">
      <div className="grid grid-cols-3 gap-3 sm:gap-6">
        {[0, 1, 2].map((index) => (
          <Bone key={index} className="h-18 rounded-control" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-x-14 gap-y-9 lg:grid-cols-2">
        <Bone className="h-92 rounded-card" />
        <Bone className="h-60 rounded-card" />
      </div>
    </Loading>
  );
}

/** Сон: отбой, две кнопки, под ними неделя и график. */
export function SleepSkeleton() {
  return (
    <Loading className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-8 py-8">
        <Bone className="h-32 w-48 rounded-card" />
        <div className="grid w-full max-w-lg grid-cols-2 gap-3">
          <Bone className="h-30 rounded-card" />
          <Bone className="h-30 rounded-card" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-x-14 gap-y-12 lg:grid-cols-2">
        <Bone className="h-92 rounded-card" />
        <Bone className="h-72 rounded-card" />
      </div>
    </Loading>
  );
}

/** Настройки: два столбца разделов. */
export function SettingsSkeleton() {
  return (
    <Loading className="grid grid-cols-1 items-start gap-x-16 gap-y-12 lg:grid-cols-2">
      {[0, 1].map((column) => (
        <div key={column} className="flex flex-col gap-4">
          <Bone className="h-6 w-40" />
          {[0, 1, 2, 3].map((row) => (
            <Bone key={row} className="h-11 rounded-control" />
          ))}
        </div>
      ))}
    </Loading>
  );
}

export function ListSkeleton() {
  return (
    <Loading className="flex max-w-3xl flex-col gap-5">
      <Bone className="h-11 rounded-control" />
      <div>
        <Rows count={8} />
      </div>
    </Loading>
  );
}
