import { useMemo, useState, useEffect } from 'react';

export default function usePagination(items, perPage = 8) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  useEffect(() => { if (page > pages) setPage(pages); }, [pages, page]);
  const slice = useMemo(
    () => items.slice((page - 1) * perPage, page * perPage),
    [items, page, perPage]
  );
  return { page, setPage, pages, slice, total: items.length };
}