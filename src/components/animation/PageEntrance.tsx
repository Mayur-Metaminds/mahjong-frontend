
"use client";

import type { ReactNode } from "react";
import { motion, type Variants } from "framer-motion";
import { useLocation } from "react-router-dom";

import { useSplashLogoTransition } from "@/components/SplashTransition";

const containerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: 0.08,
      staggerChildren: 0.14,
    },
  },
};

interface PageEntranceProps {
  children: ReactNode;
  className?: string;
  replayOnRouteChange?: boolean;
}

export function PageEntrance({
  children,
  className,
  replayOnRouteChange = true,
}: PageEntranceProps) {
  const { phase } = useSplashLogoTransition();
  const { pathname } = useLocation();

  return (
    <motion.div
    //   key={pathname}
      key={replayOnRouteChange ? pathname : "stable-entrance"}
      variants={containerVariants}
      initial="hidden"
      animate={
        phase === "complete" ? "visible" : "hidden"
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SlideUpItemProps {
  children: ReactNode;
  className?: string;
  delay?:number;
}

export function SlideUpItem({
  children,
  className,
  delay = 0,
}: SlideUpItemProps) {
  return (
    <motion.div
      custom={delay}
      variants={{
        hidden: {
          opacity: 0,
          y: 24,
        },
        visible: (customDelay: number) => ({
          opacity: 1,
          y: 0,
          transition: {
            duration: 0.55,
            delay: customDelay,
            ease: [0.22, 1, 0.36, 1],
          },
        }),
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
