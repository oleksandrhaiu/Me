/** Экраны дел: только рядом с ними нужна колонка со списками. */
export const isTaskPath = (path: string) => ["/", "/done", "/archive"].includes(path);
