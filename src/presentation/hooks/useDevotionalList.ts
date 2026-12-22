import { useCallback, useEffect, useRef, useState } from 'react';
import { devotionalService, DevotionalPage } from '@modules/church-management/devotionals/application/services/DevotionalService';
import { usePagination } from './usePagination';

const batchSize = 12;

export function useDevotionalList() {
  const [categoryId, setCategoryId] = useState<string>();
  const [result, setResult] = useState<DevotionalPage>({ devotionals: [], hasMore: false });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef(0);
  const pagination = usePagination(result.devotionals, { initialPageSize: batchSize, resetOnLengthChange: false });
  const { setCurrentPage, pageSize } = pagination;

  const reload = useCallback(async (limit = batchSize) => {
    const id = ++request.current;
    setLoading(true);
    setLoadingMore(false);
    setError(false);
    try {
      const filters = categoryId ? { isPublished: true, categoryId } : { isPublished: true };
      const page = await devotionalService.getDevotionals(filters, limit);
      if (id === request.current) setResult(page);
    } catch (cause) {
      console.error('Erro ao carregar devocionais', cause);
      if (id === request.current) setError(true);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    setCurrentPage(1);
    void reload();
    return () => { request.current++; };
  }, [reload, setCurrentPage]);

  const loadMore = async () => {
    if (!result.nextPage || loadingMore) return;
    const id = ++request.current;
    setLoadingMore(true);
    try {
      const next = await result.nextPage();
      if (request.current !== id) return;
      setResult({ ...next, devotionals: [...result.devotionals, ...next.devotionals] });
      setCurrentPage(Math.floor(result.devotionals.length / pageSize) + 1);
    } catch (cause) {
      console.error('Erro ao carregar mais devocionais', cause);
      if (id === request.current) setError(true);
    } finally {
      if (id === request.current) setLoadingMore(false);
    }
  };

  return {
    ...pagination, categoryId, setCategoryId, loading, error, loadingMore, loadMore,
    hasMore: result.hasMore && !loading && !error && pagination.currentPage === pagination.totalPages,
    refresh: () => reload(Math.max(batchSize, result.devotionals.length))
  };
}
