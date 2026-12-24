"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";

const EASE = [0.3, 0.7, 0.2, 1] as const;

/**
 * Заливка строки цветом привычки, слева направо. Впереди идёт тонкая линия света, как у рамки поля, и
 * гаснет в конце. Край мягкий: заливка шире строки ровно на него. Цель числом заливает строку по мере набора.
 */
export function HabitFill({ share }: { share: number }) {
  const still = useReducedMotion();
  // Свет только когда набралось сейчас, а не при каждом показе списка.
  const [was, setWas] = useState(share);
  const [runs, setRuns] = useState(0);
  if (was !== share) {
    setWas(share);
    setRuns((count) => (share > was ? count + 1 : 0));
  }
  return (
    <span aria-hidden className="absolute inset-0 -z-10 overflow-hidden rounded-[inherit]">
      <motion.span
        className="absolute inset-y-0 left-0 w-[110%]"
        initial={false}
        animate={{ x: `${(share - 1) * 100}%` }}
        transition={{ duration: still ? 0 : share ? 0.6 : 0.36, ease: EASE }}
      >
        <span className="absolute inset-0 bg-linear-to-r from-done/45 to-done/22 [mask-image:linear-gradient(to_right,#000_90.9%,transparent)]" />
        {/* Своё AnimatePresence: у списка initial={false}, и без него новое внутри строки не двигается. */}
        <AnimatePresence>
          {runs > 0 && !still && (
            <motion.span
              key={runs}
              className="absolute inset-y-0 left-[93%] w-0.5 bg-linear-to-b from-transparent via-done to-transparent shadow-[0_0_14px_1px] shadow-done/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0] }}
              transition={{ duration: 0.6, times: [0, 0.12, 0.45, 1] }}
            />
          )}
        </AnimatePresence>
      </motion.span>
    </span>
  );
}

/**
 * Плюс в строке: отметили — поворачивается и становится галочкой. Проседает и пускает волну так же, как
 * галочка задачи (today/check.tsx). Сам не кнопка.
 */
export function HabitPlus({ done }: { done: boolean }) {
  const still = useReducedMotion();
  // Волна только при отметке сейчас, а не при каждом показе списка.
  const [was, setWas] = useState(done);
  const [waves, setWaves] = useState(0);
  if (was !== done) {
    setWas(done);
    if (done) setWaves((count) => count + 1);
  }
  const fresh = done && waves > 0 && !still;
  const icon = "col-start-1 row-start-1 size-3.5 [stroke-width:2.2] transition duration-240";
  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={{ scale: fresh ? [1, 0.82, 1.14, 1] : 1 }}
      transition={{ duration: 0.45, times: [0, 0.25, 0.6, 1], ease: "easeOut" }}
      className={`relative grid size-7 place-items-center rounded-full transition-colors duration-240 ${
        done
          ? "bg-done text-background"
          : "bg-done/20 text-done pointer-fine:group-hover:bg-done pointer-fine:group-hover:text-background"
      }`}
    >
      <AnimatePresence>
        {fresh && (
          <motion.span
            key={waves}
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-done"
            initial={{ scale: 1, opacity: 0.6 }}
            animate={{ scale: 1.8, opacity: 0 }}
            transition={{ delay: 0.16, duration: 0.55, ease: [0.2, 0.7, 0.2, 1] }}
          />
        )}
      </AnimatePresence>
      <Icon path={ICONS.plus} className={`${icon} ${done ? "scale-40 rotate-90 opacity-0" : ""}`} />
      <Icon
        path={ICONS.check}
        className={`${icon} ${done ? "" : "scale-40 -rotate-60 opacity-0"}`}
      />
    </motion.span>
  );
}
