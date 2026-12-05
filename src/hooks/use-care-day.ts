import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { DEMO_MODE, getLocalCareDay } from '@/utils/garden-save';

export function useCareDay() {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let refreshTimer: ReturnType<typeof setTimeout>;

    function scheduleRefresh() {
      clearTimeout(refreshTimer);
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      refreshTimer = setTimeout(refreshClock, DEMO_MODE ? 250
        : Math.max(1, midnight.getTime() - now.getTime() + 50));
    }

    function refreshClock() {
      setNow(Date.now());
      scheduleRefresh();
    }

    scheduleRefresh();
    const subscription = AppState.addEventListener('change', (state) => {
      clearTimeout(refreshTimer);
      if (state === 'active') refreshClock();
    });

    return () => {
      clearTimeout(refreshTimer);
      subscription.remove();
    };
  }, []);

  function refreshNow() {
    setNow(Date.now());
  }

  return { careDay: getLocalCareDay(new Date(now)), now, refreshNow };
}
