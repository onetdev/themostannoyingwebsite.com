import type { AchievementDefinition } from '../../types';

const ACHIEVEMENT_REGISTRY: AchievementDefinition[] = [
  {
    id: 'first-visit',
    nameKey: 'achievements.registry.firstVisit.name',
    descriptionKey: 'achievements.registry.firstVisit.description',
    type: 'boolean',
  },
  {
    id: 'first-package-selection',
    nameKey: 'achievements.registry.firstPackageSelection.name',
    descriptionKey: 'achievements.registry.firstPackageSelection.description',
    type: 'boolean',
  },
  {
    id: 'first-search',
    nameKey: 'achievements.registry.firstSearch.name',
    descriptionKey: 'achievements.registry.firstSearch.description',
    type: 'boolean',
  },
  {
    id: 'right-click-rebel',
    nameKey: 'achievements.registry.rightClickRebel.name',
    descriptionKey: 'achievements.registry.rightClickRebel.description',
    type: 'progression',
    targetProgress: 20,
  },
  {
    id: 'copy-paste-criminal',
    nameKey: 'achievements.registry.copyPasteCriminal.name',
    descriptionKey: 'achievements.registry.copyPasteCriminal.description',
    type: 'progression',
    targetProgress: 5,
  },
  {
    id: 'escape-artist',
    nameKey: 'achievements.registry.escapeArtist.name',
    descriptionKey: 'achievements.registry.escapeArtist.description',
    type: 'boolean',
  },
  {
    id: 'dead-pixel-hunter',
    nameKey: 'achievements.registry.deadPixelHunter.name',
    descriptionKey: 'achievements.registry.deadPixelHunter.description',
    type: 'boolean',
  },
  {
    id: 'possessed-cursor-caught',
    nameKey: 'achievements.registry.possessedCursorCaught.name',
    descriptionKey: 'achievements.registry.possessedCursorCaught.description',
    type: 'boolean',
  },
  {
    id: 'rainbow-hunter',
    nameKey: 'achievements.registry.rainbowHunter.name',
    descriptionKey: 'achievements.registry.rainbowHunter.description',
    type: 'boolean',
    secret: true,
  },
  {
    id: 'wheel-of-fortune-spin',
    nameKey: 'achievements.registry.wheelOfFortuneSpin.name',
    descriptionKey: 'achievements.registry.wheelOfFortuneSpin.description',
    type: 'boolean',
  },
  {
    id: 'admin-login',
    nameKey: 'achievements.registry.adminLogin.name',
    descriptionKey: 'achievements.registry.adminLogin.description',
    type: 'boolean',
    secret: true,
  },
  {
    id: 'maze-special-cell',
    nameKey: 'achievements.registry.mazeSpecialCell.name',
    descriptionKey: 'achievements.registry.mazeSpecialCell.description',
    type: 'boolean',
    secret: true,
  },
  {
    id: 'maze-explorer',
    nameKey: 'achievements.registry.mazeExplorer.name',
    descriptionKey: 'achievements.registry.mazeExplorer.description',
    type: 'progression',
    targetProgress: 500,
  },
  {
    id: 'bouncing-logo-corner-hit',
    nameKey: 'achievements.registry.bouncingLogoCornerHit.name',
    descriptionKey: 'achievements.registry.bouncingLogoCornerHit.description',
    type: 'boolean',
  },
  {
    id: 'bouncing-logo-fanatic',
    nameKey: 'achievements.registry.bouncingLogoFanatic.name',
    descriptionKey: 'achievements.registry.bouncingLogoFanatic.description',
    type: 'progression',
    targetProgress: 420,
  },
  {
    id: 'love-letter-from-medic',
    nameKey: 'achievements.registry.loveLettersFromMedic.name',
    descriptionKey: 'achievements.registry.loveLettersFromMedic.description',
    type: 'progression',
    targetProgress: 5,
  },
  {
    id: 'virgin-mojito',
    nameKey: 'achievements.registry.virginMojito.name',
    descriptionKey: 'achievements.registry.virginMojito.description',
    type: 'boolean',
  },
  {
    id: 'egg-tower-loan-paid',
    nameKey: 'achievements.registry.eggTowerLoanPaid.name',
    descriptionKey: 'achievements.registry.eggTowerLoanPaid.description',
    type: 'boolean',
  },
  {
    id: 'egg-tower-datacenter-complete',
    nameKey: 'achievements.registry.eggTowerDatacenterComplete.name',
    descriptionKey:
      'achievements.registry.eggTowerDatacenterComplete.description',
    type: 'boolean',
  },
  {
    id: 'egg-tower-full-crew',
    nameKey: 'achievements.registry.eggTowerFullCrew.name',
    descriptionKey: 'achievements.registry.eggTowerFullCrew.description',
    type: 'boolean',
  },
  {
    id: 'egg-tower-egg-magnate',
    nameKey: 'achievements.registry.eggTowerEggMagnate.name',
    descriptionKey: 'achievements.registry.eggTowerEggMagnate.description',
    type: 'progression',
    targetProgress: 500,
  },
  {
    id: 'egg-tower-people-pleaser',
    nameKey: 'achievements.registry.eggTowerPeoplePleaser.name',
    descriptionKey: 'achievements.registry.eggTowerPeoplePleaser.description',
    type: 'progression',
    targetProgress: 100,
  },
];

export function getAchievementsRegistry() {
  return ACHIEVEMENT_REGISTRY;
}
