import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE = 25;

interface PaginationControlsProps {
  page: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  pageSize?: number;
}

export function PaginationControls({ page, totalItems, onPageChange, pageSize = PAGE_SIZE }: PaginationControlsProps) {
  const totalPages = Math.ceil(totalItems / pageSize);
  if (totalPages <= 1) return null;

  const start = page * pageSize + 1;
  const end = Math.min((page + 1) * pageSize, totalItems);

  return (
    <div className="flex items-center justify-between pt-2">
      <span className="text-xs text-muted-foreground">
        Showing {start}–{end} of {totalItems}
      </span>
      <div className="flex gap-1 items-center">
        <Button
          variant="outline" size="icon" className="h-7 w-7"
          disabled={page === 0} onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        {Array.from({ length: Math.min(totalPages, 7) }).map((_, i) => {
          let pageNum: number;
          if (totalPages <= 7) {
            pageNum = i;
          } else if (page < 3) {
            pageNum = i;
          } else if (page > totalPages - 4) {
            pageNum = totalPages - 7 + i;
          } else {
            pageNum = page - 3 + i;
          }
          return (
            <Button
              key={pageNum}
              variant={pageNum === page ? "default" : "outline"}
              size="icon"
              className="h-7 w-7 text-xs"
              onClick={() => onPageChange(pageNum)}
              aria-label={`Page ${pageNum + 1}`}
              aria-current={pageNum === page ? "page" : undefined}
            >
              {pageNum + 1}
            </Button>
          );
        })}
        <Button
          variant="outline" size="icon" className="h-7 w-7"
          disabled={page >= totalPages - 1} onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export function paginate<T>(items: T[], page: number, pageSize = PAGE_SIZE): T[] {
  return items.slice(page * pageSize, (page + 1) * pageSize);
}

export { PAGE_SIZE };
