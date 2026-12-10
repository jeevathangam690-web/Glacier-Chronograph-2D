const PROGRESS_STORAGE_KEY = "glacier-chronograph-progress-v1";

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
      savedProgress.version !== 1 ||
      !Array.isArray(savedProgress.completedLevelIds)
    ) {
      throw new RangeError("Saved expedition progress has an unsupported format.");
    }

    const savedIds = new Set(savedProgress.completedLevelIds);
    const unknownIds = [...savedIds].filter((id) => !this.levelsById.has(id));

    if (unknownIds.length > 0) {
      throw new RangeError(`Saved progress contains unknown levels: ${unknownIds.join(", ")}`);
    }

    for (const level of this.levels) {
      if (!savedIds.has(level.id)) {
        break;
      }

      this.completedLevelIds.add(level.id);
      const nextLevel = this.getNextLevelId(level.id);

      if (nextLevel) {
        this.unlockedLevelIds.add(nextLevel);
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

  completeLevel(levelId) {
    this.getLevel(levelId);

    if (!this.isUnlocked(levelId)) {
      throw new RangeError(`Cannot complete a locked expedition: ${levelId}`);
    }

    this.completedLevelIds.add(levelId);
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
      version: 1,
      completedLevelIds: this.levels
        .filter((level) => this.completedLevelIds.has(level.id))
        .map((level) => level.id),
    }));
  }

  getSnapshot() {
    return {
      levels: this.levels.map((level) => ({
        ...level,
        unlocked: this.isUnlocked(level.id),
        completed: this.completedLevelIds.has(level.id),
      })),
      selectedLevelId: this.selectedLevelId,
      completedCount: this.completedLevelIds.size,
      unlockedCount: this.unlockedLevelIds.size,
      totalCount: this.levels.length,
    };
  }
}
