"use client";

/**
 * Звуки синтезируются на месте, без файлов. Принципы — из звукового гида Material и Apple HIG:
 * коротко, тихо, без резкой атаки; успех — восходящий интервал, предупреждение — нисходящий.
 * Тембры два: marimba (дерево: обертоны 4× и 10× гаснут быстро, звук «тук-динь») для отклика
 * на нажатие и bell (стекло: неровные обертоны, долгий хвост) для уведомлений.
 */
type Timbre = "marimba" | "bell";
/** [частота Гц, начало с, длительность с, громкость 0–1]. Частота 0 — пауза для повтора. */
type Note = [frequency: number, start: number, length: number, gain?: number];

/** Обертоны: [во сколько раз выше, громкость, во сколько раз быстрее гаснет]. */
const PARTIALS: Record<Timbre, [number, number, number][]> = {
  marimba: [
    [1, 1, 1],
    [3.93, 0.35, 4],
    [9.87, 0.12, 9],
  ],
  bell: [
    [1, 1, 1],
    [2.76, 0.32, 1.8],
    [5.4, 0.14, 3],
    [8.93, 0.05, 5],
  ],
};

const SOUNDS = {
  // Дело или привычка сделаны: «тук-динь» на квинту вверх, как галочка в Things.
  done: {
    timbre: "marimba",
    notes: [
      [1046.5, 0, 0.32, 0.8],
      [1568, 0.075, 0.45],
    ],
  },
  // Обычное уведомление: одна мягкая стеклянная нота с хвостом.
  soft: { timbre: "bell", notes: [[1174.7, 0, 1.4]] },
  short: { timbre: "marimba", notes: [[1318.5, 0, 0.4]] },
  // Цель дня, конец фокуса, игры открыты: короткое арпеджио до-мажор вверх.
  victory: {
    timbre: "marimba",
    notes: [
      [1046.5, 0, 0.35, 0.7],
      [1318.5, 0.09, 0.35, 0.75],
      [1568, 0.18, 0.35, 0.8],
      [2093, 0.27, 0.9],
    ],
  },
  // Предупреждение: малая терция вниз, низко и тихо, без тревоги.
  warning: {
    timbre: "bell",
    notes: [
      [659.3, 0, 0.6, 0.8],
      [554.4, 0.18, 0.9, 0.8],
    ],
  },
  // Повторяется, пока не нажмут «Ок»: перелив колокольчика и пауза, а не сирена.
  alarm: {
    timbre: "bell",
    notes: [
      [1318.5, 0, 1.2],
      [1568, 0.28, 1.4],
      [0, 1.6, 1.6],
    ],
  },
} satisfies Record<string, { timbre: Timbre; notes: Note[] }>;

export type Sound = keyof typeof SOUNDS;

let context: AudioContext | undefined;

/** Браузер разрешает звук только после касания, поэтому вызывается из обработчика жеста. */
export function unlockAudio() {
  context ??= new AudioContext();
  if (context.state !== "running") void context.resume();
}

function render(audio: AudioContext, { timbre, notes }: { timbre: Timbre; notes: Note[] }) {
  const rate = audio.sampleRate;
  const total = Math.max(...notes.map(([, start, length]) => start + length));
  const buffer = audio.createBuffer(1, Math.ceil(total * rate), rate);
  const samples = buffer.getChannelData(0);
  for (const [frequency, start, length, gain = 1] of notes) {
    if (!frequency) continue;
    const from = Math.floor(start * rate);
    const count = Math.floor(length * rate);
    for (let i = 0; i < count && from + i < samples.length; i++) {
      const time = i / rate;
      // Атака 4 мс — без щелчка, но и без «вздоха»; затухание экспонентой, хвост к нулю.
      const attack = Math.min(1, time / 0.004);
      const fade = 1 - i / count;
      let tone = 0;
      for (const [ratio, level, speed] of PARTIALS[timbre]) {
        tone +=
          Math.sin(2 * Math.PI * frequency * ratio * time) *
          level *
          Math.exp((-speed * 4.5 * time) / length);
      }
      samples[from + i] += tone * attack * fade * gain * 0.09;
    }
  }
  return buffer;
}

const rendered = new Map<Sound, AudioBuffer>();
/** Отметили десять дел разом — звучит один раз, а не хором. */
const lastPlayed = new Map<Sound, number>();
const ECHO_MS = 120;

const MUTED = "me:sounds-off";
export const SOUNDS_CHANGED = "me:sounds";

/** Звуки включены на этом устройстве. */
export const soundsOn = () => localStorage.getItem(MUTED) !== "1";

export function setSoundsOn(on: boolean) {
  if (on) localStorage.removeItem(MUTED);
  else localStorage.setItem(MUTED, "1");
  window.dispatchEvent(new Event(SOUNDS_CHANGED));
}

/** Проигрывает звук и возвращает функцию остановки. */
export function playSound(sound: Sound, loop = false): () => void {
  if (!context || !soundsOn()) return () => {};
  const now = performance.now();
  if (!loop && now - (lastPlayed.get(sound) ?? -Infinity) < ECHO_MS) return () => {};
  lastPlayed.set(sound, now);
  const source = context.createBufferSource();
  if (!rendered.has(sound)) rendered.set(sound, render(context, SOUNDS[sound]));
  source.buffer = rendered.get(sound)!;
  source.loop = loop;
  source.connect(context.destination);
  source.start();
  return () => source.stop();
}
