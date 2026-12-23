/** iPhone или iPad. iPad называет себя Mac, выдаёт его только сенсорный экран. */
export function isAppleMobile(userAgent: string, touchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes("Macintosh") && touchPoints > 1);
}
