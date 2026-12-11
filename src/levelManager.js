const PROGRESS_STORAGE_KEY = "glacier-chronograph-progress-v1";
const PROGRESS_VERSION = 2;
const DEFAULT_LEVEL_STATS = {
  completed: false,
  completionTimeSeconds: null,
  mistakes: 0,
  score: 0,
  stars: 0,
  successfulSynchronizations: 0,
};

export class LevelManager {
  constructor(levels, { storage = globalThis.localStorage, storageKey = PROGRESS_STORAGE_KEY } = {}) {
    if (!Array.isArray(levels) || levels.length !== 5) {
      throw new RangeError("Glacier Chronograph requires exactly five level configurations.");
    }

    const levelIds = levels.map((level) => level.id);

    if (
      levelIds.some((id) => !id) ||
      new Set(levelIds).size !== levels.length ||
      levels.some((level, index) => level.number !== index + 1)
    ) {
      throw new RangeError("Level ids must be unique and levels must be numbered 1 through 5.");
    }

    if (
      !storage ||
      typeof storage.getItem !== "function" ||
      typeof storage.setItem !== "function"
    ) {
      throw new TypeError("Level progression requires browser-compatible persistent storage.");
    }

    this.levels = levels;
    this.levelsById = new Map(levels.map((level) => [level.id, level]));
    this.storage = storage;
    this.storageKey = storageKey;
    this.completedLevelIds = new Set();
    this.unlockedLevelIds = new Set([levels[0].id]);
    this.levelStats = new Map(
      levels.map((level) => [level.id, { ...DEFAULT_LEVEL_STATS }]),
    );
    this.selectedLevelId = levels[0].id;
    this.restoreProgress();
  }

  restoreProgress() {
    const serialized = this.storage.getItem(this.storageKey);

    if (!serialized) {
      return;
    }

    let savedProgress;

    try {
      savedProgress = JSON.parse(serialized);
    } catch (error) {
      throw new Error("Saved expedition progress is invalid JSON.", { cause: error });
    }

    if (
      !savedProgress ||
      (savedProgress.version !== 1 && savedProgress.version !== PROGRESS_VERSION) ||
      !Array.isArray(savedProgress.completedLevelIds)
    ) {
      throw new RangeError("Saved expedition progress has an unsupported format.");
    }

    const savedIds = new Set(savedProgress.completedLevelIds);
    const unknownIds = [...savedIds].filter((id) => !this.levelsById.has(id));

    if (unknownIds.length > 0) {
      throw new RangeError(`Saved progress contains unknown levels: ${unknownIds.join(", ")}`);
    }

    const savedStats = savedProgress.levelStats || {};

    for (const level of this.levels) {
      if (!savedIds.has(level.id)) {
        break;
      }

      this.completedLevelIds.add(level.id);
      const nextLevel = this.getNextLevelId(level.id);

      if (nextLevel) {
        this.unlockedLevelIds.add(nextLevel);
      }

      const stats = savedStats[level.id];

      if (stats && typeof stats === "object") {
        this.levelStats.set(level.id, {
          completed: true,
          completionTimeSeconds: Number.isFinite(stats.completionTimeSeconds)
            ? Math.max(0, stats.completionTimeSeconds)
            : null,
          mistakes: Number.isInteger(stats.mistakes)
            ? Math.max(0, stats.mistakes)
            : 0,
          score: Number.isFinite(stats.score)
            ? Math.max(0, stats.score)
            : 0,
          stars: Number.isInteger(stats.stars)
            ? Math.max(0, Math.min(3, stats.stars))
            : 0,
          successfulSynchronizations: Number.isInteger(
            stats.successfulSynchronizations,
          )
            ? Math.max(0, stats.successfulSynchronizations)
            : 0,
        });
      }
    }

    const preferredLevelId = this.levels.find((level) =>
      this.unlockedLevelIds.has(level.id) && !this.completedLevelIds.has(level.id),
    )?.id;
    this.selectedLevelId = preferredLevelId ||
      this.levels[this.levels.length - 1].id;
  }

  getLevel(levelId) {
    const level = this.levelsById.get(levelId);

    if (!level) {
      throw new RangeError(`Unknown expedition: ${levelId}`);
    }

    return level;
  }

  isUnlocked(levelId) {
    return this.unlockedLevelIds.has(levelId);
  }

  selectLevel(levelId) {
    this.getLevel(levelId);

    if (!this.isUnlocked(levelId)) {
      throw new RangeError(`Expedition is locked: ${levelId}`);
    }

    this.selectedLevelId = levelId;
    return levelId;
  }

  getNextLevelId(levelId) {
    const index = this.levels.findIndex((level) => level.id === levelId);
    return index >= 0 ? this.levels[index + 1]?.id || null : null;
  }

  completeLevel(levelId, {
    completionTimeSeconds = 0,
    mistakes = 0,
    successfulSynchronizations = 1,
  } = {}) {
    this.getLevel(levelId);

    if (!this.isUnlocked(levelId)) {
      throw new RangeError(`Cannot complete a locked expedition: ${levelId}`);
    }

    if (
      !Number.isFinite(completionTimeSeconds) ||
      completionTimeSeconds < 0 ||
      !Number.isInteger(mistakes) ||
      mistakes < 0 ||
      !Number.isInteger(successfulSynchronizations) ||
      successfulSynchronizations < 0
    ) {
      throw new RangeError("Completion statistics must use valid numeric values.");
    }

    const level = this.getLevel(levelId);
    const previousStats = this.levelStats.get(levelId);
    const score = this.calculateScore(
      level,
      completionTimeSeconds,
      mistakes,
      successfulSynchronizations,
    );
    const stars = this.calculateStars(
      level,
      completionTimeSeconds,
      mistakes,
      successfulSynchronizations,
    );
    const nextStats = {
      completed: true,
      completionTimeSeconds,
      mistakes,
      score,
      stars,
      successfulSynchronizations,
    };

    this.completedLevelIds.add(levelId);
    this.levelStats.set(levelId, {
      ...nextStats,
      score: Math.max(previousStats?.score || 0, score),
      stars: Math.max(previousStats?.stars || 0, stars),
      completionTimeSeconds: previousStats?.completionTimeSeconds !== null &&
        previousStats?.completionTimeSeconds !== undefined &&
        previousStats.completionTimeSeconds <= completionTimeSeconds
        ? previousStats.completionTimeSeconds
        : completionTimeSeconds,
      mistakes: previousStats?.mistakes !== undefined &&
        previousStats.mistakes <= mistakes
        ? previousStats.mistakes
        : mistakes,
      successfulSynchronizations: Math.max(
        previousStats?.successfulSynchronizations || 0,
        successfulSynchronizations,
      ),
    });
    const nextLevelId = this.getNextLevelId(levelId);

    if (nextLevelId) {
      this.unlockedLevelIds.add(nextLevelId);
      this.selectedLevelId = nextLevelId;
    } else {
      this.selectedLevelId = levelId;
    }

    this.saveProgress();
    return this.getSnapshot();
  }

  saveProgress() {
    this.storage.setItem(this.storageKey, JSON.stringify({
      version: PROGRESS_VERSION,
      completedLevelIds: this.levels
        .filter((level) => this.completedLevelIds.has(level.id))
        .map((level) => level.id),
      levelStats: Object.fromEntries(this.levelStats),
    }));
  }

  calculateScore(level, completionTimeSeconds, mistakes, successfulSynchronizations) {
    const difficultyMultiplier = 1 + (level.number - 1) * 0.18;
    const timeBonus = Math.max(0, 1800 - completionTimeSeconds * 9);
    const accuracyBonus = Math.max(0, 900 - mistakes * 180);
    const synchronizationBonus = successfulSynchronizations * 300;

    return Math.round(
      (timeBonus + accuracyBonus + synchronizationBonus) * difficultyMultiplier,
    );
  }

  calculateStars(level, completionTimeSeconds, mistakes, successfulSynchronizations) {
    const timeTarget = 35 + level.number * 25;
    const mistakeTarget = Math.max(1, level.mistakeLimit || 3);
    let stars = 1;

    if (
      completionTimeSeconds <= timeTarget &&
      mistakes <= Math.ceil(mistakeTarget / 2) &&
      successfulSynchronizations >= 1
    ) {
      stars = 2;
    }

    if (
      completionTimeSeconds <= timeTarget * 0.65 &&
      mistakes === 0 &&
      successfulSynchronizations >= 2
    ) {
      stars = 3;
    }

    return stars;
  }

  resetProgress() {
    this.completedLevelIds.clear();
    this.unlockedLevelIds = new Set([this.levels[0].id]);
    this.selectedLevelId = this.levels[0].id;
    this.levelStats = new Map(
      this.levels.map((level) => [level.id, { ...DEFAULT_LEVEL_STATS }]),
    );
    this.saveProgress();
  }

  getSnapshot() {
    return {
      levels: this.levels.map((level) => ({
        ...level,
        unlocked: this.isUnlocked(level.id),
        completed: this.completedLevelIds.has(level.id),
        stats: { ...(this.levelStats.get(level.id) || DEFAULT_LEVEL_STATS) },
      })),
      selectedLevelId: this.selectedLevelId,
      completedCount: this.completedLevelIds.size,
      unlockedCount: this.unlockedLevelIds.size,
      totalCount: this.levels.length,
      totalScore: [...this.levelStats.values()]
        .reduce((total, stats) => total + stats.score, 0),
      totalStars: [...this.levelStats.values()]
        .reduce((total, stats) => total + stats.stars, 0),
      maxStars: this.levels.length * 3,
    };
  }
}
