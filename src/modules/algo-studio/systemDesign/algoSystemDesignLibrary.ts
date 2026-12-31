import { BASE_SYSTEM_DESIGN_LIBRARY } from './algoSystemDesignBase.ts';
import { PACK_BACK_FRONT_SEC_SCENARIOS } from './algoSystemDesignPackBackFrontSec.ts';
import { PACK_BONUS_SCENARIOS } from './algoSystemDesignPackBonus.ts';
import { PACK_CLOUD_NET_SCENARIOS } from './algoSystemDesignPackCloudNet.ts';
import { PACK_GIT_DOCKER_SCENARIOS } from './algoSystemDesignPackGitDocker.ts';
import { PACK_MASTERCLASS_60S_SCENARIOS } from './algoSystemDesignPackMasterclass60s.ts';
import type { SystemDesignScenario } from './algoSystemDesignTypes.ts';

export { BASE_SYSTEM_DESIGN_LIBRARY };

export const SYSTEM_DESIGN_LIBRARY: SystemDesignScenario[] = [
  ...BASE_SYSTEM_DESIGN_LIBRARY,
  ...PACK_MASTERCLASS_60S_SCENARIOS,
  ...PACK_GIT_DOCKER_SCENARIOS,
  ...PACK_CLOUD_NET_SCENARIOS,
  ...PACK_BACK_FRONT_SEC_SCENARIOS,
  ...PACK_BONUS_SCENARIOS,
];
