import { useRef, useMemo, useState, useCallback } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import "./VirtualGrid.css";

interface VirtualGridProps<T> {
  items: T[];
  /**
   * Minimum card width in px. Column count is derived from this + container width.
   * @default 140
   */
  minCardWidth?: number;
  /**
   * Gap between cards in px.
   * @default 16
   */
  gap?: number;
  /**
   * Aspect ratio of the card (height / width). 2/3 poster = 1.5
   * @default 1.5
   */
  cardAspect?: number;
  /**
   * Extra height below the card image (title, meta, etc.) in px.
   * @default 44
   */
  metaHeight?: number;
  /** Number of extra rows to render outside the visible area. @default 4 */
  overscan?: number;
  /** Unique key for each item. */
  getKey: (item: T) => string | number;
  /** Render a single card. Width is passed so the card can use it if needed. */
  renderItem: (item: T, cardWidth: number) => React.ReactNode;
  /** Shown while loading */
  loading?: boolean;
  loadingText?: string;
  emptyText?: string;
}

export default function VirtualGrid<T>({
  items,
  minCardWidth = 140,
  gap = 16,
  cardAspect = 1.5,
  metaHeight = 44,
  overscan = 4,
  getKey,
  renderItem,
  loading = false,
  loadingText = "Loading...",
  emptyText = "No items found",
}: VirtualGridProps<T>) {
  const [containerWidth, setContainerWidth] = useState(800);
  const scrollRef = useRef<HTMLDivElement>(null);

  const containerRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      // subtract padding (gap on each side)
      setContainerWidth(entry.contentRect.width - gap * 2);
    });
    observer.observe(node);
  }, [gap]);

  const colCount = Math.max(1, Math.floor((containerWidth + gap) / (minCardWidth + gap)));
  const cardWidth = (containerWidth - gap * (colCount - 1)) / colCount;
  const rowHeight = Math.round(cardWidth * cardAspect) + metaHeight + gap;

  const rows = useMemo(() => {
    const result: T[][] = [];
    for (let i = 0; i < items.length; i += colCount) {
      result.push(items.slice(i, i + colCount));
    }
    return result;
  }, [items, colCount]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan,
  });

  if (loading) {
    return <div className="vgrid-state">{loadingText}</div>;
  }

  if (items.length === 0) {
    return <div className="vgrid-state">{emptyText}</div>;
  }

  return (
    <div className="vgrid-container" ref={containerRef}>
      <div className="vgrid-scroll" ref={scrollRef}>
        <div
          style={{
            height: rowVirtualizer.getTotalSize(),
            width: "100%",
            position: "relative",
          }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualRow) => (
            <div
              key={virtualRow.key}
              style={{
                position: "absolute",
                top: virtualRow.start,
                left: 0,
                width: "100%",
                display: "flex",
                gap,
                paddingBottom: gap,
              }}
            >
              {rows[virtualRow.index].map((item) => (
                <div
                  key={getKey(item)}
                  style={{ width: cardWidth, flexShrink: 0 }}
                >
                  {renderItem(item, cardWidth)}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
