import Link from "next/link";

const LINK =
  "grid size-11 place-items-center rounded-full text-muted transition-colors hover:text-foreground";
const ICON = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  className: "size-6",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** На телефоне в нижнем меню шесть разделов, остальное живёт в углу экрана. */
export function PhoneLinks({ tasks = false }: { tasks?: boolean }) {
  return (
    <div className="absolute -top-1 right-0 flex md:hidden">
      {tasks && (
        <>
          <Link href="/done" aria-label="Выполненные" className={LINK}>
            <svg {...ICON}>
              <path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.5 12.3l2.5 2.5 4.5-5" />
            </svg>
          </Link>
          <Link href="/archive" aria-label="Архив" className={LINK}>
            <svg {...ICON}>
              <path d="M3 5h18v4H3zM5 9v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" />
            </svg>
          </Link>
        </>
      )}
      {!tasks && (
        <>
          <Link href="/roadmaps" aria-label="Карты" className={LINK}>
            <svg {...ICON}>
              <path d="M9 4 3.5 6.5v13L9 17l6 2.5 5.5-2.5V4L15 6.5 9 4Zm0 0v13m6-10.5v13" />
            </svg>
          </Link>
          <Link href="/state" aria-label="Состояние" className={LINK}>
            <svg {...ICON}>
              <path d="M12 20s-8-4.7-8-10.3A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.7C20 15.3 12 20 12 20Z" />
            </svg>
          </Link>
        </>
      )}
      <Link href="/settings" aria-label="Аккаунт" className={LINK}>
        <svg {...ICON}>
          <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20a7.5 7.5 0 0 1 15 0" />
        </svg>
      </Link>
    </div>
  );
}
