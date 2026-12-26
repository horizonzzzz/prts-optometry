export type Run = Readonly<{
  status: 'playing' | 'recalled' | 'complete';
  hasDoubleJump: boolean;
  recallCount: number;
  rescuedElysium: boolean;
  metThorns: boolean;
  sectionTitle: string;
}>;

export function createRun(): Run {
  return {
    status: 'playing',
    hasDoubleJump: false,
    recallCount: 0,
    rescuedElysium: false,
    metThorns: false,
    sectionTitle: 'DECK-01 · 外廊甲板',
  };
}

export function finishStep(run: Run, failed: boolean, reachedGoal: boolean): Run {
  if (run.status !== 'playing') return run;
  let status: Run['status'] = 'playing';
  if (failed) status = 'recalled';
  else if (reachedGoal) status = 'complete';
  return {
    ...run,
    status,
    recallCount: run.recallCount + Number(failed),
  };
}

export function retryRun(run: Run): Run {
  return { ...run, status: 'playing' };
}

export function unlockDoubleJump(run: Run): Run {
  if (run.hasDoubleJump && run.rescuedElysium) return run;
  return { ...run, hasDoubleJump: true, rescuedElysium: true };
}

export function markThornsMet(run: Run): Run {
  if (run.metThorns) return run;
  return { ...run, metThorns: true };
}

export function setSectionTitle(run: Run, title: string): Run {
  if (run.sectionTitle === title) return run;
  return { ...run, sectionTitle: title };
}
