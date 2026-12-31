import type { SystemDesignCategory, SystemDesignScenario } from '../systemDesign/algoSystemDesignTypes.ts';

export interface GeneratedSocialCopy {
  scenarioId: string;
  lang: 'fr' | 'en';
  title: string;
  hooks: string[];
  description: string;
  hashtags: string[];
  fullCopy: string;
}

const CATEGORY_HASHTAGS_FR: Record<SystemDesignCategory, string[]> = {
  git_github: ['#Git', '#GitHub', '#WorkflowDev', '#CI_CD', '#DevFR'],
  docker_k8s: ['#Docker', '#Kubernetes', '#CloudNative', '#DevOps', '#Conteneurs'],
  backend: ['#Backend', '#SystemDesign', '#ArchitectureLogicielle', '#Microservices', '#DevFR'],
  frontend: ['#Frontend', '#React', '#WebDev', '#PerformanceWeb', '#DevFR'],
  api: ['#API', '#REST', '#GraphQL', '#Backend', '#WebDev'],
  network: ['#Reseau', '#TCP', '#HTTP', '#Infrastructure', '#DevOps'],
  security: ['#Cybersecurite', '#Auth', '#ZeroTrust', '#DevSecOps', '#WebSecurity'],
  devops: ['#DevOps', '#Cloud', '#SRE', '#Infrastructure', '#Automatisation'],
};

const CATEGORY_HASHTAGS_EN: Record<SystemDesignCategory, string[]> = {
  git_github: ['#Git', '#GitHub', '#VersionControl', '#SoftwareEngineering', '#Coding'],
  docker_k8s: ['#Docker', '#Kubernetes', '#CloudNative', '#DevOps', '#Containers'],
  backend: ['#Backend', '#SystemDesign', '#SoftwareArchitecture', '#Microservices', '#Coding'],
  frontend: ['#Frontend', '#React', '#WebDev', '#WebPerformance', '#JavaScript'],
  api: ['#API', '#REST', '#GraphQL', '#BackendDev', '#SoftwareEngineering'],
  network: ['#Networking', '#TCP', '#HTTP', '#Infrastructure', '#DevOps'],
  security: ['#Cybersecurity', '#AppSec', '#ZeroTrust', '#DevSecOps', '#InfoSec'],
  devops: ['#DevOps', '#CloudComputing', '#SRE', '#CICD', '#Infrastructure'],
};

function tagToHashtag(raw: string): string {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '');
  return clean.length >= 2 ? `#${clean}` : '';
}

export function generateSocialCopy(
  scenario: SystemDesignScenario,
  lang: 'fr' | 'en' = 'fr',
): GeneratedSocialCopy {
  const isFr = lang === 'fr';
  const stepCount =
    scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine' ? scenario.steps.length : 2;
  const dur = scenario.defaultDurationSec;

  const hooks = isFr
    ? [
        `Tu penses connaître ${scenario.title} ? Voici ce qui se passe vraiment sous le capot en ${dur} secondes.`,
        `90% des devs utilisent ${scenario.title} tous les jours sans voir ces ${stepCount} étapes critiques.`,
        `Arrête de deviner comment fonctionne ${scenario.title} — schéma animé étape par étape.`,
      ]
    : [
        `Think you know ${scenario.title}? Here is what actually happens under the hood in ${dur} seconds.`,
        `90% of engineers use ${scenario.title} every day without seeing these ${stepCount} critical steps.`,
        `Stop guessing how ${scenario.title} works — animated step-by-step breakdown.`,
      ];

  const title = isFr
    ? `${scenario.title} expliqué en ${dur}s (${scenario.subtitle})`
    : `${scenario.title} Explained in ${dur}s (${scenario.subtitle})`;

  const bullets: string[] = [];
  if (scenario.kind === 'storyboard' || scenario.kind === 'anatomy_machine') {
    scenario.steps.slice(0, 5).forEach((s, idx) => {
      bullets.push(`${idx + 1}. ${s.badge} — ${s.caption}`);
    });
    if (scenario.steps.length > 5) {
      bullets.push(
        isFr
          ? `… et ${scenario.steps.length - 5} autres étapes dans la vidéo complète.`
          : `… plus ${scenario.steps.length - 5} more stages in the full animation.`,
      );
    }
  } else {
    bullets.push(`- ${scenario.left.name} : ${scenario.left.verdictTitle} (${scenario.left.subtitle})`);
    bullets.push(`- ${scenario.right.name} : ${scenario.right.verdictTitle} (${scenario.right.subtitle})`);
    if (scenario.bottomTakeaway) bullets.push(`- ${scenario.bottomTakeaway}`);
  }

  const takeaways = scenario.outroTakeaways.slice(0, 3);
  const cta = isFr
    ? 'Enregistre ce post pour tes entretiens System Design et dis-moi en commentaire quelle architecture tu veux voir demain.'
    : 'Save this post for your next System Design interview and comment which architecture we should animate next.';

  const descriptionLines = [
    hooks[0],
    '',
    isFr ? 'Ce qui se passe étape par étape :' : 'What happens step by step:',
    ...bullets,
    ...(takeaways.length > 0
      ? ['', isFr ? 'Points clés à retenir :' : 'Key takeaways:', ...takeaways.map((t) => `- ${t}`)]
      : []),
    '',
    cta,
  ];
  const description = descriptionLines.join('\n');

  const tagSet = new Set<string>();
  const baseTags = isFr ? CATEGORY_HASHTAGS_FR[scenario.category] : CATEGORY_HASHTAGS_EN[scenario.category];
  baseTags.forEach((t) => tagSet.add(t));
  scenario.tags.forEach((t) => {
    const h = tagToHashtag(t);
    if (h) tagSet.add(h);
  });
  tagSet.add(isFr ? '#TechFR' : '#TechTok');
  tagSet.add('#Programming');

  const hashtags = Array.from(tagSet).slice(0, 12);
  const fullCopy = `${title}\n\n${description}\n\n${hashtags.join(' ')}`;

  return {
    scenarioId: scenario.id,
    lang,
    title,
    hooks,
    description,
    hashtags,
    fullCopy,
  };
}

function escapeCsvCell(val: string): string {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates an RFC-4180 UTF-8 CSV (with Excel BOM) containing ready-to-publish
 * titles, hooks, descriptions, and hashtags for a batch of scenarios.
 */
export function exportBatchSocialCopyCsv(
  scenarios: SystemDesignScenario[],
  lang: 'fr' | 'en' = 'fr',
): string {
  const header = [
    'scenario_id',
    'category',
    'lang',
    'duration_sec',
    'title',
    'hook_1',
    'hook_2',
    'hook_3',
    'description',
    'hashtags',
  ];
  const rows = [header.map(escapeCsvCell).join(',')];
  for (const sc of scenarios) {
    const copy = generateSocialCopy(sc, lang);
    rows.push(
      [
        sc.id,
        sc.category,
        lang,
        String(sc.defaultDurationSec),
        copy.title,
        copy.hooks[0] ?? '',
        copy.hooks[1] ?? '',
        copy.hooks[2] ?? '',
        copy.description,
        copy.hashtags.join(' '),
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }
  return `\uFEFF${rows.join('\r\n')}`;
}
