// A navigator-local set of focused editors, containing callbacks only, never content.
export function createSaveBeforeNavigation() {
  const writers = new Set<() => Promise<boolean>>();
  let navigating = false;
  return {
    register(flush: () => Promise<boolean>) {
      writers.add(flush);
      return () => { writers.delete(flush); };
    },
    async run(navigate: () => void) {
      if (navigating) return false;
      navigating = true;
      try {
        const results = await Promise.allSettled([...writers].map((flush) => flush()));
        if (results.some((result) => result.status === 'rejected' || !result.value)) return false;
        navigate();
        return true;
      } finally { navigating = false; }
    },
  };
}
