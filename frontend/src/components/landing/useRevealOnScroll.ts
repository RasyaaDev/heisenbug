import { useEffect, useRef, useState } from 'react';

export function useRevealOnScroll<T extends HTMLElement = HTMLDivElement>(threshold = 0.05) {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || document.documentElement.dataset.reduceMotion === 'true') {
      setVisible(true);
      return;
    }

    function checkVisible(): boolean {
      const rect = el!.getBoundingClientRect();
      if (rect.top <= window.innerHeight + 60) {
        setVisible(true);
        return true;
      }
      return false;
    }

    if (checkVisible()) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight + 60) {
            setVisible(true);
            observer.disconnect();
            window.removeEventListener('scroll', onScroll);
            break;
          }
        }
      },
      { threshold: Math.min(threshold, 0.05), rootMargin: '0px 0px 60px 0px' },
    );

    function onScroll() {
      if (checkVisible()) {
        observer.disconnect();
        window.removeEventListener('scroll', onScroll);
      }
    }

    observer.observe(el);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [threshold]);

  return { ref, visible };
}
