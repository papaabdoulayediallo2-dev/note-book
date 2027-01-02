import { DOCKER_LESSONS_CATALOG, type DevopsLessonEntry } from './dockerLessonsData.ts';
import { CICD_LESSONS_CATALOG } from './cicdLessonsData.ts';

export type { DevopsLessonEntry };
export { DOCKER_LESSONS_CATALOG, CICD_LESSONS_CATALOG };

export const DEVOPS_LESSONS_CATALOG: DevopsLessonEntry[] = [
  ...DOCKER_LESSONS_CATALOG,
  ...CICD_LESSONS_CATALOG,
];
