import { useEffect, useRef } from 'react';

export function useHorizontalTabScroll(activeKey) {
  const containerRef = useRef(null);
  const tabRefs = useRef({});

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const handleWheel = (e) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  useEffect(() => {
    const activeEl = tabRefs.current[activeKey];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [activeKey]);

  const registerTabRef = (key) => (node) => {
    if (node) {
      tabRefs.current[key] = node;
    } else {
      delete tabRefs.current[key];
    }
  };

  return { containerRef, registerTabRef };
}
