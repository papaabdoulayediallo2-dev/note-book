import type { SystemDesignScenario } from './algoSystemDesignTypes.ts';

let cachedExtraPacks: SystemDesignScenario[] | null = null;
let inflightPromise: Promise<SystemDesignScenario[]> | null = null;

/**
 * Dynamically lazy-loads the 5 extended System Design scenario packs (203 scenarios)
 * via ESM dynamic import() so Vite splits each pack into its own on-demand chunk.
 */
export function loadExtraSystemDesignPacks(): Promise<SystemDesignScenario[]> {
  if (cachedExtraPacks) return Promise.resolve(cachedExtraPacks);
  if (inflightPromise) return inflightPromise;

  inflightPromise = Promise.all([
    import('./algoSystemDesignPackMasterclass60s.ts'),
    import('./algoSystemDesignPackGitDocker.ts'),
    import('./algoSystemDesignPackCloudNet.ts'),
    import('./algoSystemDesignPackBackFrontSec.ts'),
    import('./algoSystemDesignPackBonus.ts'),
  ])
    .then(([pMaster, pGit, pCloud, pBack, pBonus]) => {
      cachedExtraPacks = [
        ...pMaster.PACK_MASTERCLASS_60S_SCENARIOS,
        ...pGit.PACK_GIT_DOCKER_SCENARIOS,
        ...pCloud.PACK_CLOUD_NET_SCENARIOS,
        ...pBack.PACK_BACK_FRONT_SEC_SCENARIOS,
        ...pBonus.PACK_BONUS_SCENARIOS,
      ];
      return cachedExtraPacks;
    })
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}
