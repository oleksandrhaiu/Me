import { describe, expect, it } from "vitest";
import { findLinks, linkify, shortLink } from "@/lib/rules/links";

const found = (text: string) => findLinks(text).map(({ from, to }) => text.slice(from, to));

describe("адреса в тексте", () => {
  it("узнаёт с https и без", () => {
    const room = "https://classroom.google.com/c/ODc4MTgwNDk3MjA1/a/ODg3MDM4OTEzNjc1/details";
    expect(found(`Домашка ${room} и google.com`)).toEqual([room, "google.com"]);
    expect(found("www.site.ua/page?x=1, t.me/chat.")).toEqual([
      "www.site.ua/page?x=1",
      "t.me/chat",
    ]);
    expect(findLinks("google.com")[0].href).toBe("https://google.com/");
  });
  it("не трогает обычный текст", () => {
    for (const text of [
      "Обновить node.js",
      "и.о директора",
      "Сделал.Потом",
      "v2.10.3",
      "a@b.com",
      "10.30",
    ])
      expect(found(text)).toEqual([]);
  });
  it("скобки и точки в конце — не адрес, парная скобка — адрес", () => {
    expect(found("(см. https://a.com/x).")).toEqual(["https://a.com/x"]);
    expect(found("https://en.wikipedia.org/wiki/A_(b)")).toEqual([
      "https://en.wikipedia.org/wiki/A_(b)",
    ]);
  });
  it("длинный адрес показывает коротко", () => {
    expect(shortLink("https://classroom.google.com/c/ODc4MTgwNDk3MjA1/details")).toBe(
      "classroom.google.com/…",
    );
    expect(shortLink("https://google.com/")).toBe("google.com");
  });

  it("в заметке адрес становится ссылкой, готовую и код не трогает", () => {
    expect(linkify("см. google.com тут")).toBe("см. [google.com](https://google.com/) тут");
    expect(linkify("a.com и b.com", 5)).toBe("[a.com](https://a.com/) и b.com");
    for (const line of ["[тут](https://a.com/)", "`a.com`", "просто текст"])
      expect(linkify(line)).toBe(line);
  });
});
