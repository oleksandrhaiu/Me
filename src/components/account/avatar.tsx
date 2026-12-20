import type { Person } from "@/lib/people/types";

/** Фото, а если его нет — первая буква имени. Эмодзи не показываем: в Windows они чужие. */
export function Avatar({
  person,
  className = "",
}: {
  person: Pick<Person, "name" | "photo">;
  className?: string;
}) {
  const shape = `shrink-0 rounded-full ${className}`;
  if (person.photo) {
    return (
      // Фото уже уменьшено при загрузке, второй раз обрабатывать его незачем.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${person.photo}`}
        alt=""
        draggable={false}
        className={`bg-primary/25 object-cover ${shape}`}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`grid place-items-center bg-primary/25 leading-none font-bold text-foreground uppercase ${shape}`}
    >
      {[...person.name][0] || "?"}
    </span>
  );
}
