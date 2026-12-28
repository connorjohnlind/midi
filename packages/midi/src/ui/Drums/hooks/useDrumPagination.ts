import { useEffect, useRef, useState } from "react";

export const useDrumPagination = (pageCount: number, hasPagination: boolean) => {
  const [pageIndex, setPageIndex] = useState(0);
  const activeBtnRef = useRef<HTMLButtonElement>(null!);
  const paginationStripRef = useRef<HTMLDivElement>(null!);
  const shouldScrollActivePageRef = useRef(false);

  const changePage = (next: number) => {
    if (next < 0 || next >= pageCount || next === pageIndex) return;
    shouldScrollActivePageRef.current = true;
    setPageIndex(next);
  };

  useEffect(() => {
    if (!shouldScrollActivePageRef.current) {
      return;
    }

    shouldScrollActivePageRef.current = false;
    const strip = paginationStripRef.current;
    const activeBtn = activeBtnRef.current;
    if (!strip || !activeBtn) return;

    const stripRect = strip.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const left = btnRect.left - stripRect.left + strip.scrollLeft;
    const right = left + btnRect.width;
    const viewLeft = strip.scrollLeft;
    const viewRight = viewLeft + strip.clientWidth;

    if (left < viewLeft) {
      strip.scrollTo({ left: Math.max(0, left - 4), behavior: "smooth" });
      return;
    }

    if (right > viewRight) {
      strip.scrollTo({
        left: Math.max(0, right - strip.clientWidth + 4),
        behavior: "smooth",
      });
    }
  }, [pageIndex]);

  useEffect(() => {
    if (!hasPagination) return;
    const strip = paginationStripRef.current;
    if (!strip) return;

    const handleWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      if (strip.scrollWidth <= strip.clientWidth) return;
      event.preventDefault();
      strip.scrollLeft += event.deltaY;
    };

    strip.addEventListener("wheel", handleWheel, { passive: false });
    return () => strip.removeEventListener("wheel", handleWheel);
  }, [hasPagination]);

  return {
    activeBtnRef,
    changePage,
    pageIndex,
    paginationStripRef,
  };
};
