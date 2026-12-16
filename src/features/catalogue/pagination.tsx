import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/lightswind/pagination";

function pageNumbers(page: number, total: number) {
  if (total <= 5) return Array.from({length: total}, (_, index) => index + 1);

  const nearby = [1, page - 1, page, page + 1, total]
    .filter(number => number >= 1 && number <= total);
  const sorted = [...new Set(nearby)].sort((a, b) => a - b);

  return sorted.flatMap((number, index): (number | string)[] => {
    const previous = sorted[index - 1];
    if (previous === undefined || number - previous === 1) return [number];
    if (number - previous === 2) return [previous + 1, number];
    return ["gap-" + previous, number];
  });
}

export function CataloguePagination({
  page, pages, hrefForPage,
}: {
  page: number;
  pages: number;
  hrefForPage: (number: number) => string;
}) {
  if (pages === 0 || (pages === 1 && page === 1)) return null;

  return (
    <Pagination aria-label="Catalogue pages">
      <PaginationContent>
        {page > 1 && (
          <PaginationItem>
            <PaginationPrevious data-catalogue-page href={hrefForPage(Math.min(page - 1, pages))} />
          </PaginationItem>
        )}
        {pageNumbers(Math.min(page, pages), pages).map(number => (
          <PaginationItem key={number}>
            {typeof number === "number" ? (
              <PaginationLink data-catalogue-page href={hrefForPage(number)} isActive={number === page} aria-label={"Page " + number}>
                {number}
              </PaginationLink>
            ) : <PaginationEllipsis />}
          </PaginationItem>
        ))}
        {page < pages && (
          <PaginationItem>
            <PaginationNext data-catalogue-page href={hrefForPage(page + 1)} />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}
