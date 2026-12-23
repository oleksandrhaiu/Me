import { ImageResponse } from "next/og";
import { iconSvg } from "@/lib/rules/app-icon";
import { DEFAULT_THEME, isAccent, isTheme } from "@/lib/rules/appearance";

const SIDE = 180;

/** Иконка для экрана «Домой» в цветах темы. Своего в ней ничего нет, поэтому открыта без входа. */
export function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const theme = query.get("theme");
  const accent = `#${query.get("accent")}`;
  const svg = iconSvg(isTheme(theme) ? theme : DEFAULT_THEME, isAccent(accent) ? accent : null);
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element
    <img alt="" width={SIDE} height={SIDE} src={`data:image/svg+xml;base64,${btoa(svg)}`} />,
    {
      width: SIDE,
      height: SIDE,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
