
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

import { AnimatePresence, motion } from "framer-motion";

type LogoPhase = "center" | "moving" | "complete";

interface SplashLogoContextValue {
  logoTargetRef: RefObject<HTMLDivElement | null>;
  phase: LogoPhase;
}

const SplashLogoContext =
  createContext<SplashLogoContextValue | null>(null);

export function useSplashLogoTransition() {
  const context = useContext(SplashLogoContext);

  if (!context) {
    throw new Error(
      "useSplashLogoTransition must be used inside SplashTransition"
    );
  }

  return context;
}

export function BrandMark() {
  return (
    <span className="block h-full w-full overflow-hidden rounded-full">
      <img
        src="/assets/logo-m.png"
        alt="Mahjerie"
        className="h-full w-full scale-[1.18] object-cover"
      />
    </span>
  );
}

interface SplashTransitionProps {
  children: ReactNode;
}

interface LogoPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function SplashTransition({
  children,
}: SplashTransitionProps) {
  const logoTargetRef = useRef<HTMLDivElement | null>(null);

  const [phase, setPhase] = useState<LogoPhase>("center");
  const [target, setTarget] = useState<LogoPosition | null>(null);

  const [showBackdrop, setShowBackdrop] = useState(true);
  const [showMovingLogo, setShowMovingLogo] = useState(true);

  // Initial logo position: exact center of viewport.
  const [startPosition] = useState(() => ({
    x: window.innerWidth / 2 - 32,
    y: window.innerHeight / 2 - 32,
  }));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const targetElement = logoTargetRef.current;

      if (!targetElement) {
        setPhase("complete");
        setShowBackdrop(false);
        return;
      }

      // Measure the actual sidebar logo position.
      const rect = targetElement.getBoundingClientRect();

      setTarget({
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
      });

      setPhase("moving");
    }, 900);

    return () => window.clearTimeout(timer);
  }, []);

  const handleLogoAnimationComplete = () => {
    if (phase === "moving") {
      // Logo has reached its destination.
      // Keep it visible while the background fades.
      setPhase("complete");
      setShowBackdrop(false);
    }
  };

  return (
    <SplashLogoContext.Provider
      value={{
        logoTargetRef,
        phase,
      }}
    >
      {/* White background fades independently */}
      <AnimatePresence
        onExitComplete={() => {
          setShowMovingLogo(false);
        }}
      >
        {showBackdrop && (
          <motion.div
            key="splash-background"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: 0.4,
              ease: "easeInOut",
            }}
            className="fixed inset-0 z-[50] bg-white"
          />
        )}
      </AnimatePresence>

      {/* ONE logo instance: never replaced during movement */}
      {/* Previous splash logo colors retained: bg-neutral-900 text-white */}
      {showMovingLogo && (
        <motion.div
          initial={false}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            x: startPosition.x,
            y: startPosition.y,
            width: 64,
            height: 64,
            zIndex: 60,
          }}
          animate={
            target
              ? {
                  x: target.x,
                  y: target.y,
                  width: target.width,
                  height: target.height,
                }
              : {
                  x: startPosition.x,
                  y: startPosition.y,
                  width: 64,
                  height: 64,
                }
          }
          transition={{
            duration: 1.35,
            ease: [0.22, 1, 0.36, 1],
          }}
          onAnimationComplete={handleLogoAnimationComplete}
<<<<<<< HEAD
          className="flex items-center justify-center overflow-hidden rounded-full"
          // className="flex items-center justify-center rounded-2xl bg-[var(--color-primary)] text-[var(--color-primary-foreground)] shadow-lg"
=======
          className="flex items-center justify-center rounded-full bg-[var(--color-primary)] text-[var(--color-primary-foreground)] shadow-lg"
>>>>>>> e882f823ea87e55efeab565e48302b33de26e70b
        >
          <BrandMark />
        </motion.div>
      )}

      {children}
    </SplashLogoContext.Provider>
  );
}
