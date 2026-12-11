import { useState, useEffect, useCallback } from 'react';
import { checkApiHealth } from '../services/api';

/**
 * Custom hook to fetch and refresh backend + MongoDB health status.
 */
export function useApiHealth() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await checkApiHealth();
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(err.message || 'Unable to reach backend server');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { health, loading, error, refresh };
}
