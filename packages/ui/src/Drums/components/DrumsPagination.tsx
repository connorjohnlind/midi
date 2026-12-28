import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import type { Ref } from "react";
import { Button } from "../../Button/Button.tsx";
import { TEXT } from "../TEXT.ts";
import { styles } from "../styles/Drums.styles.ts";

type DrumsPaginationProps = {
  accentColor?: string;
  activeBtnRef: Ref<HTMLButtonElement>;
  changePage: (next: number) => void;
  pageIndex: number;
  pageLabels: string[];
  paginationStripRef: Ref<HTMLDivElement>;
};

export const DrumsPagination = ({
  accentColor,
  activeBtnRef,
  changePage,
  pageIndex,
  pageLabels,
  paginationStripRef,
}: DrumsPaginationProps) => (
  <div style={styles.pagination} data-test="drums-pagination">
    <Button
      mode="icon"
      variant="ghost"
      accentColor={accentColor}
      onClick={() => changePage(0)}
      aria-label={TEXT.FIRST_PAGE}
      disabled={pageIndex === 0}
      type="button"
    >
      <ChevronsLeft size={15} style={styles.rowRevealIconStatic} />
    </Button>
    <Button
      mode="icon"
      variant="ghost"
      accentColor={accentColor}
      onClick={() => changePage(pageIndex - 1)}
      aria-label={TEXT.PREVIOUS_PAGE}
      disabled={pageIndex === 0}
      type="button"
    >
      <ChevronLeft size={15} style={styles.rowRevealIconStatic} />
    </Button>
    <div
      className="cue-no-scrollbar"
      style={styles.paginationStripFit}
      ref={paginationStripRef}
      data-test="drums-pagination-strip"
    >
      {pageLabels.map((label, i) => (
        <Button
          key={i}
          mode="pagination"
          variant="ghost"
          active={i === pageIndex}
          accentColor={accentColor}
          ref={i === pageIndex ? activeBtnRef : null}
          onClick={() => changePage(i)}
          data-test={`drums-page-button-${i}`}
          type="button"
        >
          {label}
        </Button>
      ))}
    </div>
    <Button
      mode="icon"
      variant="ghost"
      accentColor={accentColor}
      onClick={() => changePage(pageIndex + 1)}
      aria-label={TEXT.NEXT_PAGE}
      disabled={pageIndex === pageLabels.length - 1}
      type="button"
    >
      <ChevronRight size={15} style={styles.rowRevealIconStatic} />
    </Button>
    <Button
      mode="icon"
      variant="ghost"
      accentColor={accentColor}
      onClick={() => changePage(pageLabels.length - 1)}
      aria-label={TEXT.LAST_PAGE}
      disabled={pageIndex === pageLabels.length - 1}
      type="button"
    >
      <ChevronsRight size={15} style={styles.rowRevealIconStatic} />
    </Button>
  </div>
);

DrumsPagination.displayName = "DrumsPagination";
