/** Контурный значок 16×16. */
export function Icon({ path, className = "size-4" }: { path: string; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export const ICONS = {
  calendar:
    "M5 1.5v2m6-2v2M2.5 6.5h11M4 3h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 12 14H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 3Z",
  subtask: "M3 2.5v7A1.5 1.5 0 0 0 4.5 11H7m3.5-2.5v5M8 11h5",
  parent: "M8 13.5V6m-3 3 3-3 3 3M3 2.5h10",
  pin: "M6 2h4l-.5 4.5L12 9H4l2.5-2.5L6 2Zm2 7v5",
  list: "M2.5 4h.01M2.5 8h.01M2.5 12h.01M5.5 4h8m-8 4h8m-8 4h8",
  tag: "M2.5 2.5H8l5.5 5.5L8 13.5 2.5 8V2.5Zm3 3h.01",
  note: "M3 3.5h10M3 8h10M3 12.5h6",
  gear: "M6.9 3.4L7.0 1.7L9.0 1.7L9.1 3.4L10.4 4.0L11.8 2.8L13.2 4.2L12.0 5.6L12.6 6.9L14.3 7.0L14.3 9.0L12.6 9.1L12.0 10.4L13.2 11.8L11.8 13.2L10.4 12.0L9.1 12.6L9.0 14.3L7.0 14.3L6.9 12.6L5.6 12.0L4.2 13.2L2.8 11.8L4.0 10.4L3.4 9.1L1.7 9.0L1.7 7.0L3.4 6.9L4.0 5.6L2.8 4.2L4.2 2.8L5.6 4.0ZM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  expand: "M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9",
  focus: "M8 4.5V8l2.5 1.5M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12Z",
  copy: "M6 6h7.5v7.5H6zM10 6V2.5H2.5V10H6",
  link: "M6.5 9.5l3-3M7 4.5l1.5-1.5a3 3 0 0 1 4.5 4.5L11.5 9M9 11.5 7.5 13A3 3 0 0 1 3 8.5L4.5 7",
  archive: "M2 3h12v3H2zM3 6v6.5a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5V6M6.5 9h3",
  trash: "M2.5 4h11M6 4V2.5h4V4M4 4l.5 9.5h7L12 4M6.8 7v4m2.4-4v4",
  more: "M3 8h.01M8 8h.01M13 8h.01",
  close: "M3 8h10m-4-4 4 4-4 4",
  back: "M10 3.5 5.5 8l4.5 4.5",
  next: "M6 3.5 10.5 8 6 12.5",
  share: "M8 10V2m-3 3 3-3 3 3M3 8v5.5h10V8",
  plus: "M8 3v10M3 8h10",
  edit: "m3 13 .6-3L10.8 2.8a1 1 0 0 1 1.4 0l1 1a1 1 0 0 1 0 1.4L6 12.4 3 13Z",
  up: "M3 2.5h10M8 13.5V6M4.5 9 8 5.5 11.5 9",
  hide: "M2 2l12 12M6.5 6.6a2 2 0 0 0 2.8 2.9M4.5 4.6C2.9 5.6 1.8 7.2 1.5 8c.7 1.7 3 4.5 6.5 4.5 1.2 0 2.2-.3 3.1-.8M7 3.6c3.9-.5 6.6 2.5 7.5 4.4-.3.7-.8 1.4-1.5 2.2",
  filter: "M2.5 4h11M4.5 8h7M6.5 12h3",
  settings: "M2.5 5h6m3 0h2m-11 6h2m3 0h6M10 3.5v3m-4 3v3",
  grip: "M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01",
  check: "M3 8.5 6.5 12 13 4.5",
  done: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12ZM5.5 8.2l1.8 1.8 3.2-3.6",
  folder:
    "M2 4.5A1.5 1.5 0 0 1 3.5 3h2.6l1.6 1.8h4.8A1.5 1.5 0 0 1 14 6.3v5.2a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5v-7Z",
  image:
    "M3.5 2.5h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM3 12l3.5-4 2.5 3 1.5-1.5L13 12M10.5 6h.01",
} as const;
