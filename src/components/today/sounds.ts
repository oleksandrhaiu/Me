"use client";

// Звуки синтезируются на месте: [частота, начало, длительность] в Гц и секундах.
type Note = [frequency: number, start: number, length: number];

const SOUNDS = {
  soft: [
    [392, 0, 0.6],
    [523, 0.25, 0.8],
  ],
  short: [
    [660, 0, 0.18],
    [660, 0.25, 0.18],
  ],
  victory: [
    [523, 0, 0.2],
    [659, 0.15, 0.2],
    [784, 0.3, 0.2],
    [1047, 0.45, 0.7],
  ],
  warning: [
    [330, 0, 0.25],
    [247, 0.25, 0.45],
  ],
  alarm: [
    [880, 0, 0.25],
    [880, 0.35, 0.25],
    [1175, 0.7, 0.45],
    [0, 1.2, 0.8],
  ],
} satisfies Record<string, Note[]>;

export type Sound = keyof typeof SOUNDS;

let context: AudioContext | undefined;

/** Браузер разрешает звук только после касания, поэтому вызывается из обработчика жеста. */
export function unlockAudio() {
  context ??= new AudioContext();
  if (context.state !== "running") void context.resume();
}

function render(audio: AudioContext, notes: Note[]): AudioBuffer {
  const total = Math.max(...notes.map(([, start, length]) => start + length));
  const buffer = audio.createBuffer(1, Math.ceil(total * audio.sampleRate), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (const [frequency, start, length] of notes) {
    const from = Math.floor(start * audio.sampleRate);
    const count = Math.floor(length * audio.sampleRate);
    for (let i = 0; i < count && from + i < samples.length; i++) {
      const time = i / audio.sampleRate;
      // Быстрая атака и плавное затухание, чтобы не было щелчков.
      const envelope = Math.min(1, time / 0.01) * (1 - i / count) ** 2;
      samples[from + i] += Math.sin(2 * Math.PI * frequency * time) * envelope * 0.3;
    }
  }
  return buffer;
}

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
  const source = context.createBufferSource();
  source.buffer = render(context, SOUNDS[sound]);
  source.loop = loop;
  source.connect(context.destination);
  source.start();
  return () => source.stop();
}
