"use client";

import { useSyncExternalStore } from "react";
import { isAppleMobile } from "@/lib/rules/install";

const subscribe = () => () => {};
const onApple = () => isAppleMobile(navigator.userAgent, navigator.maxTouchPoints);
const fromIcon = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  Boolean((navigator as { standalone?: boolean }).standalone);

/** Сайт открыт в браузере на iPhone или iPad: его ещё можно поставить на экран «Домой». */
export const useCanInstall = () =>
  useSyncExternalStore(
    subscribe,
    () => onApple() && !fromIcon(),
    () => false,
  );

/** Gloria открыта с иконки на iPhone или iPad. */
export const useInstalled = () =>
  useSyncExternalStore(
    subscribe,
    () => onApple() && fromIcon(),
    () => false,
  );
