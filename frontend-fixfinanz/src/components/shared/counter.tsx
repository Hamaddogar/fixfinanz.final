"use client";
import { useState, useEffect, useRef, useCallback } from "react";

const useCounter = (
  end: number,
  duration: number = 2000,
  startCounting: boolean,
): number => {
  const [count, setCount] = useState<number>(0);

  useEffect(() => {
    if (!startCounting) return;

    // Always restart from 0 when we begin counting (or when `end` changes).
    setCount(0);

    let startTime: number | null = null;
    let animationFrame: number;

    const animate = (currentTime: number) => {
      if (!startTime) startTime = currentTime;
      const progress = Math.min((currentTime - startTime) / duration, 1);

      const easeOutQuart = 1 - Math.pow(1 - progress, 4);
      // Use rounding to avoid a long initial "0" period when `end` is small.
      setCount(Math.round(easeOutQuart * end));

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animationFrame = requestAnimationFrame(animate);

    return () => {
      if (animationFrame) {
        cancelAnimationFrame(animationFrame);
      }
    };
  }, [end, duration, startCounting]);

  return count;
};

interface CounterProps {
  end?: number;
  duration?: number;
  className?: string;
  /** Start counting automatically after a short delay (does not wait for IntersectionObserver). */
  startImmediately?: boolean;
  /** Delay before starting the animation when `startImmediately` is true (ms). */
  startDelayMs?: number;
  /** If IntersectionObserver never fires, start counting after this delay (ms). */
  fallbackStartAfterMs?: number;
}

const Counter: React.FC<CounterProps> = ({
  end = 2465,
  duration = 2000,
  className = "font-bold text-2xl",
  startImmediately = false,
  startDelayMs = 0,
  fallbackStartAfterMs = 800,
}) => {
  const [isInView, setIsInView] = useState<boolean>(false);
  const counterRef = useRef<HTMLHeadingElement>(null);
  const count = useCounter(end, duration, isInView);

  // Create a stable callback for the intersection observer
  const handleIntersection = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [entry] = entries;
      if (entry.isIntersecting) {
        setIsInView(true);
      }
    },
    []
  );

  useEffect(() => {
    // Auto-start mode: delay a bit so users can actually SEE the animation (useful
    // when the element fades in with CSS/AOS).
    if (startImmediately) {
      const t = setTimeout(() => setIsInView(true), startDelayMs);
      return () => clearTimeout(t);
    }

    // IntersectionObserver mode + fallback.
    const fallbackTimer = setTimeout(() => {
      setIsInView(true);
    }, fallbackStartAfterMs);

    const currentRef = counterRef.current;
    if (!currentRef || typeof IntersectionObserver === 'undefined') {
      return () => {
        clearTimeout(fallbackTimer);
      };
    }

    const observer = new IntersectionObserver(handleIntersection, {
      threshold: 0.1,
    });

    observer.observe(currentRef);

    return () => {
      clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, [handleIntersection, startImmediately, startDelayMs, fallbackStartAfterMs]);

  return (
    <h1 ref={counterRef} className={className}>
      {count}+
    </h1>
  );
};

export default Counter;
