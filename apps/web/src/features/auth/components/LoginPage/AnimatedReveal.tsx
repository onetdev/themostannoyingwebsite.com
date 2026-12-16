'use client';

import { cn } from 'cn';
import { motion, useReducedMotion } from 'motion/react';
import { type PropsWithChildren, useEffect, useState } from 'react';

interface AnimatedRevealProps {
  className?: string;
}

export function AnimatedReveal({
  children,
  className,
}: PropsWithChildren<AnimatedRevealProps>) {
  const reduceMotion = useReducedMotion();
  const [isRevealing, setIsRevealing] = useState(true);

  useEffect(() => {
    if (reduceMotion) {
      setIsRevealing(false);
    }
  }, [reduceMotion]);

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, height: 0, y: -8 }}
      animate={reduceMotion ? undefined : { opacity: 1, height: 'auto', y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      onAnimationComplete={() => setIsRevealing(false)}
      className={cn(
        'flex flex-col gap-5',
        isRevealing && 'overflow-hidden',
        className,
      )}
    >
      {children}
    </motion.div>
  );
}
