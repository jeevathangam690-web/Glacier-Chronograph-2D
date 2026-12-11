export class GameUI {
  constructor() {
    this.shell = document.querySelector(".game-shell");
    this.status = document.querySelector("#game-status");
    this.hazardStatus = document.querySelector("#hazard-status");
    this.syncWindowStatus = document.querySelector("#sync-window-status");
    this.clock = document.querySelector("#game-clock");
    this.levelNumber = document.querySelector("#hud-level-number");
    this.levelName = document.querySelector(".hud__level-name");
    this.beatPhase = document.querySelector("#hud-beat-phase");
    this.beatBpm = document.querySelector("#hud-beat-bpm");
    this.relayProgress = document.querySelector("#hud-relay-progress");
    this.relayStatus = document.querySelector("#hud-relay-status");
    this.attempts = document.querySelector("#hud-attempts");
    this.playerPosition = document.querySelector("#hud-player-position");
    this.objectivePanel = document.querySelector("#hud-objective");
    this.objectiveLabel = document.querySelector("#hud-objective-label");
    this.objectiveTitle = document.querySelector("#hud-objective-title");
    this.objectiveText = document.querySelector("#hud-objective-text");
    this.objectiveFill = document.querySelector("#hud-objective-fill");
    this.objectiveProgress = document.querySelector("#hud-objective-progress");
    this.notification = document.querySelector("#hud-notification");
    this.notificationTitle = document.querySelector("#hud-notification-title");
    this.notificationMessage = document.querySelector("#hud-notification-message");
    this.levelFooterName = document.querySelector("#level-footer-name");
    this.pauseButton = document.querySelector("#pause-button");
    this.pauseLabel = document.querySelector("#pause-label");
    this.pauseOverlay = document.querySelector("#pause-overlay");
    this.resumeButton = document.querySelector("#resume-button");
    this.pauseRestartButton = document.querySelector("#pause-restart");
    this.pauseMenuButton = document.querySelector("#pause-menu");
    this.mainMenu = document.querySelector("#main-menu");
    this.levelScreen = document.querySelector("#level-screen");
    this.levelGrid = document.querySelector("#level-grid");
    this.levelProgress = document.querySelector("#level-progress");
    this.totalScore = document.querySelector("#total-score");
    this.totalStars = document.querySelector("#total-stars");
    this.statisticsTotalScore = document.querySelector("#statistics-total-score");
    this.statisticsList = document.querySelector("#statistics-list");
    this.levelStartButton = document.querySelector("#level-start");
    this.expeditionResult = document.querySelector("#expedition-result");
    this.resultEyebrow = document.querySelector("#expedition-result-eyebrow");
    this.resultTitle = document.querySelector("#expedition-result-title");
    this.resultMessage = document.querySelector("#expedition-result-message");
    this.resultMark = document.querySelector("#expedition-result-mark");
    this.resultTime = document.querySelector("#expedition-result-time");
    this.resultTimeContainer = document.querySelector(".expedition-result__time");
    this.resultContinue = document.querySelector("#expedition-continue");
    this.resultRestartButton = document.querySelector("#result-restart");
    this.tutorialHint = document.querySelector("#tutorial-hint");
    this.tutorialHintStep = document.querySelector("#tutorial-hint-step");
    this.tutorialHintInstruction = document.querySelector("#tutorial-hint-instruction");
    this.infoPanel = document.querySelector("#info-panel");
    this.chronographOpenButton = document.querySelector("#chronograph-open");
    this.chronographPanel = document.querySelector("#chronograph-panel");
    this.chronographTutorialNote = document.querySelector("#chronograph-tutorial-note");
    this.syncWindowMeter = document.querySelector("#sync-window-meter");
    this.syncWindowTime = document.querySelector("#sync-window-time");
    this.syncWindowFill = document.querySelector("#sync-window-fill");
    this.toleranceRange = document.querySelector("#tolerance-range");
    this.toleranceLockNote = document.querySelector("#tolerance-lock-note");
    this.laneSwitcher = document.querySelector("#lane-switcher");
    this.laneTimelineRows = document.querySelector("#lane-timeline-rows");
    this.lanePanels = document.querySelector("#lane-panels");
    this.mode = "menu";
    this.pauseHandler = null;
    this.startHandler = null;
    this.restartHandler = null;
    this.menuHandler = null;
    this.relayTestHandler = null;
    this.tutorialOpenHandler = null;
    this.relayChronograph = null;
    this.laneInteractionHandler = () => true;
    this.gameState = null;
    this.lastPanelTrigger = null;
    this.selectedLevelId = null;
    this.levelManager = null;
    this.laneMarkupSignature = "";
    this.laneElements = new Map();
    this.hudRelayMarkupSignature = "";
    this.hudRelayElements = new Map();
    this.lastHudNotificationSignature = "";

    this.pauseButton.addEventListener("click", () => this.pauseHandler?.());
    this.resumeButton.addEventListener("click", () => this.pauseHandler?.());
    this.pauseRestartButton.addEventListener("click", () =>
      this.requestRestart(),
    );
    this.pauseMenuButton.addEventListener("click", () =>
      this.requestMainMenu(),
    );
    this.shell.addEventListener("click", (event) => {
      this.handleChronographClick(event);
      this.handleMenuClick(event);
    });
    this.infoPanel.addEventListener("change", (event) => this.handleSettingChange(event));
    this.chronographPanel.addEventListener("input", (event) => this.handleChronographInput(event));
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !this.infoPanel.hidden) {
        this.closePanel();
      } else if (event.key === "Escape" && !this.chronographPanel.hidden) {
        this.closeChronographPanel();
      }
    });
  }

  updateSynchronizationWindowMeter(snapshot) {
    const total = snapshot.synchronizationWindowSeconds;
    const isVisible = total !== null && !snapshot.bridgeActivationRequested;
    this.syncWindowMeter.hidden = !isVisible;

    if (!isVisible) {
      return;
    }

    const remaining = Math.max(0, snapshot.synchronizationWindowRemainingSeconds);
    const displayedSeconds = Math.ceil(remaining);
    this.syncWindowTime.textContent = `${displayedSeconds}s`;
    this.syncWindowMeter.setAttribute("aria-valuemax", String(total));
    this.syncWindowMeter.setAttribute("aria-valuenow", String(displayedSeconds));
    this.syncWindowMeter.classList.toggle("is-urgent", remaining <= 8);
    this.syncWindowFill.style.transform = `scaleX(${remaining / total})`;
  }

  setPauseHandler(handler) {
    this.pauseHandler = handler;
  }

  setStartHandler(handler) {
    this.startHandler = handler;
  }

  setRestartHandler(handler) {
    this.restartHandler = handler;
  }

  setMenuHandler(handler) {
    this.menuHandler = handler;
  }

  requestRestart() {
    const level = this.levelManager?.getLevel(this.gameState.currentLevelId);
    const confirmed = window.confirm(
      `Restart ${level?.name || "this level"}? Your current progress will be reset.`,
    );

    if (confirmed) {
      this.expeditionResult.hidden = true;
      this.pauseOverlay.hidden = true;
      this.restartHandler?.();
    }
  }

  requestMainMenu() {
    this.expeditionResult.hidden = true;
    this.pauseOverlay.hidden = true;
    this.setMode("menu");
    this.menuHandler?.();
  }

  setRelayTestHandler(handler) {
    this.relayTestHandler = handler;
  }

  setTutorialOpenHandler(handler) {
    this.tutorialOpenHandler = handler;
  }

  setLevelManager(levelManager) {
    this.levelManager = levelManager;
    this.selectedLevelId = levelManager.getSnapshot().selectedLevelId;
    this.renderLevelSelection();
  }

  setRelayChronograph(relayChronograph) {
    this.relayChronograph = relayChronograph;
  }

  setLaneInteractionHandler(handler) {
    this.laneInteractionHandler = handler;
  }

  handleChronographClick(event) {
    const laneButton = event.target.closest("[data-lane-action]");

    if (laneButton) {
      if (laneButton.dataset.laneAction === "select") {
        this.selectLane(laneButton.dataset.laneId);
      } else if (laneButton.dataset.laneAction === "adjust") {
        if (!this.laneInteractionHandler(laneButton.dataset.laneId)) {
          return;
        }

        this.relayChronograph.adjustLane(
          laneButton.dataset.laneId,
          Number(laneButton.dataset.steps),
        );
        this.renderChronographPanel();
      }

      return;
    }

    const actionButton = event.target.closest("[data-relay-action]");

    if (!actionButton) {
      return;
    }

    switch (actionButton.dataset.relayAction) {
      case "open":
        this.openChronographPanel();
        break;
      case "close":
        this.closeChronographPanel();
        break;
      case "test":
        this.relayTestHandler?.(this.relayChronograph.testSynchronization());
        this.renderChronographPanel();
        break;
      default:
        break;
    }
  }

  handleChronographInput(event) {
    if (event.target.matches(".lane-phase-input")) {
      if (!this.laneInteractionHandler(event.target.dataset.laneId)) {
        this.renderChronographPanel();
        return;
      }

      this.relayChronograph.setLaneOffset(
        event.target.dataset.laneId,
        Number(event.target.value),
      );
    } else if (event.target.id === "tolerance-range") {
      this.relayChronograph.setTolerance(Number(event.target.value));
    } else {
      return;
    }

    this.renderChronographPanel();
  }

  openChronographPanel() {
    this.chronographPanel.hidden = false;
    this.chronographOpenButton.setAttribute("aria-expanded", "true");
    this.tutorialOpenHandler?.();
    this.renderChronographPanel();
    this.chronographPanel.querySelector(".chronograph-panel__close").focus();
  }

  selectLane(laneId, openPanel = false) {
    this.relayChronograph.selectLane(laneId);

    if (openPanel) {
      this.chronographPanel.hidden = false;
      this.chronographOpenButton.setAttribute("aria-expanded", "true");
      this.tutorialOpenHandler?.();
      this.chronographPanel.querySelector(".chronograph-panel__close").focus();
    }

    this.renderChronographPanel();
  }

  refreshChronographPanel() {
    this.renderChronographPanel();
  }

  closeChronographPanel(restoreFocus = true) {
    if (this.chronographPanel.hidden) {
      return;
    }

    this.chronographPanel.hidden = true;
    this.chronographOpenButton.setAttribute("aria-expanded", "false");

    if (restoreFocus && this.mode === "game") {
      this.chronographOpenButton.focus();
    }
  }

  renderChronographPanel() {
    if (!this.relayChronograph || this.chronographPanel.hidden) {
      return;
    }

    const snapshot = this.gameState?.getRelaySnapshot() ||
      this.relayChronograph.getSnapshot();
    const phase = Math.floor(snapshot.beatPhaseDegrees).toString().padStart(3, "0");
    const intensity = Math.exp(-snapshot.beatProgress * 5);

    document.querySelector("#master-beat-phase").textContent = `${phase}°`;
    document.querySelector("#master-beat-bpm").textContent =
      String(Math.round(snapshot.beatsPerMinute));
    document.querySelector("#master-beat-count").textContent =
      snapshot.beatCount.toString().padStart(3, "0");
    const mistakeReadout = document.querySelector("#mistake-readout");
    mistakeReadout.hidden = snapshot.mistakeLimit === null;

    if (snapshot.mistakeLimit !== null) {
      mistakeReadout.textContent =
        `SYNCHRONIZATION MISTAKES ${snapshot.mistakeCount}/${snapshot.mistakeLimit}`;
    }

    document.querySelector("#master-beat-indicator").style.setProperty(
      "--beat-intensity",
      intensity.toFixed(3),
    );
    this.toleranceRange.value = String(snapshot.toleranceDegrees);
    this.toleranceRange.step = snapshot.toleranceAdjustable ? "5" : "1";
    this.toleranceRange.disabled = !snapshot.toleranceAdjustable;
    this.toleranceLockNote.hidden = snapshot.toleranceAdjustable;
    document.querySelector("#tolerance-value").textContent = `±${snapshot.toleranceDegrees}°`;
    this.ensureLaneMarkup(snapshot);

    this.renderLanes(snapshot);
    this.renderSynchronizationFeedback(snapshot);
    this.updateSynchronizationWindowMeter(snapshot);
    this.updateChronographTutorialNote();
  }

  updateChronographTutorialNote() {
    const snapshot = this.gameState?.getTutorialSnapshot();
    const showNote = [
      "synchronize-relay",
      "bridge-activating",
      "cross-bridge",
      "split-intro",
      "split-partial",
      "split-bridges",
      "split-exit",
      "shattered-intro",
      "shattered-partial",
      "shattered-bridges",
      "shattered-exit",
      "divide-intro",
      "divide-partial",
      "divide-sequence",
      "divide-activating",
      "divide-active",
      "master-relays",
      "master-sequence",
      "master-activating",
      "master-summit",
    ].includes(snapshot?.stage);
    this.chronographTutorialNote.hidden = !showNote;

    if (showNote && this.chronographTutorialNote.textContent !== snapshot.instruction) {
      this.chronographTutorialNote.textContent = snapshot.instruction;
    }
  }

  ensureLaneMarkup(snapshot) {
    const signature = snapshot.lanes.map((lane) =>
      `${lane.id}:${lane.name}:${lane.targets.map((target) => `${target.id}:${target.name}`).join(",")}`
    ).join("|");

    if (signature === this.laneMarkupSignature) {
      return;
    }

    this.laneMarkupSignature = signature;
    this.laneElements.clear();
    this.laneSwitcher.replaceChildren();
    this.laneTimelineRows.replaceChildren();
    this.lanePanels.replaceChildren();

    snapshot.lanes.forEach((lane, index) => {
      const tab = document.createElement("button");
      tab.className = "lane-tab";
      tab.type = "button";
      tab.id = `lane-tab-${index}`;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", `lane-panel-${index}`);
      tab.dataset.laneAction = "select";
      tab.dataset.laneId = lane.id;

      const tabName = document.createElement("span");
      tabName.className = "lane-tab__name";
      tabName.textContent = lane.name;
      const tabPhase = document.createElement("b");
      tabPhase.className = "lane-tab__phase";
      const tabStatus = document.createElement("span");
      tabStatus.className = "lane-tab__status";
      const tabVisibility = document.createElement("span");
      tabVisibility.className = "lane-tab__visibility";
      tab.append(tabName, tabPhase, tabStatus, tabVisibility);
      this.laneSwitcher.append(tab);

      const timelineRow = document.createElement("div");
      timelineRow.className = "lane-timeline-row";
      timelineRow.setAttribute("role", "group");
      timelineRow.setAttribute("aria-label", `${lane.name} timing lane`);
      const timelineLabel = document.createElement("div");
      timelineLabel.className = "lane-timeline-row__label";
      const timelineName = document.createElement("span");
      timelineName.textContent = lane.name;
      const timelineStatus = document.createElement("b");
      timelineStatus.className = "lane-timeline-row__status";
      timelineLabel.append(timelineName, timelineStatus);

      const timelineTrack = document.createElement("div");
      timelineTrack.className = "lane-timeline-row__track";
      for (const tick of ["start", "quarter", "half", "three-quarter", "end"]) {
        const tickMark = document.createElement("span");
        tickMark.className = `relay-timeline__tick relay-timeline__tick--${tick}`;
        timelineTrack.append(tickMark);
      }
      const masterMark = document.createElement("span");
      masterMark.className = "relay-timeline__master-mark";
      const masterRunner = document.createElement("span");
      masterRunner.className = "lane-timeline-row__runner";
      timelineTrack.append(masterMark, masterRunner);

      const markers = new Map();
      for (const target of lane.targets) {
        const marker = document.createElement("span");
        marker.className = "lane-timeline-row__target";
        marker.title = target.name;
        marker.setAttribute("aria-hidden", "true");
        markers.set(target.id, marker);
        timelineTrack.append(marker);
      }

      timelineRow.append(timelineLabel, timelineTrack);
      this.laneTimelineRows.append(timelineRow);

      const panel = document.createElement("section");
      panel.className = "lane-adjustment";
      panel.id = `lane-panel-${index}`;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tab.id);
      panel.dataset.lanePanel = lane.id;

      const panelHeading = document.createElement("div");
      panelHeading.className = "lane-adjustment__heading";
      const titleGroup = document.createElement("div");
      const eyebrow = document.createElement("span");
      eyebrow.className = "lane-adjustment__eyebrow";
      eyebrow.textContent = "SELECTED LANE";
      const title = document.createElement("h3");
      title.className = "lane-adjustment__title";
      title.textContent = lane.name;
      titleGroup.append(eyebrow, title);
      const readout = document.createElement("div");
      readout.className = "lane-adjustment__readout";
      const phaseValue = document.createElement("b");
      phaseValue.className = "lane-adjustment__phase";
      const status = document.createElement("span");
      status.className = "lane-adjustment__status";
      readout.append(phaseValue, status);
      panelHeading.append(titleGroup, readout);

      const targetList = document.createElement("div");
      targetList.className = "lane-targets";
      const targetChips = new Map();
      for (const target of lane.targets) {
        const chip = document.createElement("span");
        chip.className = "lane-target-chip";
        chip.textContent = target.name;
        targetChips.set(target.id, chip);
        targetList.append(chip);
      }

      const controls = document.createElement("div");
      controls.className = "lane-adjustment__controls";
      const decrement = document.createElement("button");
      decrement.type = "button";
      decrement.className = "relay-step";
      decrement.dataset.laneAction = "adjust";
      decrement.dataset.laneId = lane.id;
      decrement.dataset.steps = "-1";
      decrement.setAttribute("aria-label", `Decrease ${lane.name} phase offset`);
      decrement.textContent = "−";
      const label = document.createElement("label");
      label.className = "sr-only";
      label.htmlFor = `lane-phase-${index}`;
      label.textContent = `${lane.name} phase offset`;
      const input = document.createElement("input");
      input.id = `lane-phase-${index}`;
      input.className = "lane-phase-input";
      input.type = "range";
      input.min = "-180";
      input.max = "165";
      input.step = String(snapshot.stepDegrees);
      input.dataset.laneId = lane.id;
      const increment = document.createElement("button");
      increment.type = "button";
      increment.className = "relay-step";
      increment.dataset.laneAction = "adjust";
      increment.dataset.laneId = lane.id;
      increment.dataset.steps = "1";
      increment.setAttribute("aria-label", `Increase ${lane.name} phase offset`);
      increment.textContent = "+";
      controls.append(decrement, label, input, increment);
      const hint = document.createElement("span");
      hint.className = "lane-adjustment__hint";
      hint.textContent = "Phase controls engage when this lane enters the spotlight.";
      panel.append(panelHeading, targetList, controls, hint);
      this.lanePanels.append(panel);

      this.laneElements.set(lane.id, {
        tab,
        tabPhase,
        tabStatus,
        tabVisibility,
        timelineRow,
        timelineStatus,
        masterRunner,
        markers,
        panel,
        title,
        phaseValue,
        status,
        input,
        decrement,
        increment,
        targetChips,
      });
    });
  }

  renderLanes(snapshot) {
    for (const lane of snapshot.lanes) {
      const elements = this.laneElements.get(lane.id);
      const signedValue = this.formatPhase(lane.phaseOffsetDegrees);
      const laneStatus = lane.required
        ? lane.synchronized ? "ALIGNED" : "OUT OF PHASE"
        : "OPTIONAL";
      const visibilityStatus = lane.illuminated ? "IN LIGHT" : "IN SHADOW";

      elements.tab.setAttribute("aria-selected", String(lane.id === snapshot.selectedLaneId));
      elements.tab.tabIndex = lane.id === snapshot.selectedLaneId ? 0 : -1;
      elements.tabPhase.textContent = `${signedValue}°`;
      elements.tabStatus.textContent = laneStatus;
      elements.tabVisibility.textContent = visibilityStatus;
      elements.tab.classList.toggle("is-selected", lane.id === snapshot.selectedLaneId);
      elements.tab.classList.toggle("is-synchronized", lane.synchronized);
      elements.tab.classList.toggle("is-unsynchronized", lane.required && !lane.synchronized);
      elements.tab.classList.toggle("is-illuminated", lane.illuminated);

      elements.timelineRow.classList.toggle("is-synchronized", lane.synchronized);
      elements.timelineRow.classList.toggle("is-unsynchronized", lane.required && !lane.synchronized);
      elements.timelineRow.classList.toggle("is-illuminated", lane.illuminated);
      elements.timelineStatus.textContent = laneStatus;
      elements.masterRunner.style.left = `${snapshot.beatProgress * 100}%`;
      elements.panel.hidden = lane.id !== snapshot.selectedLaneId;
      elements.panel.dataset.illuminated = String(lane.illuminated);
      elements.title.textContent = lane.name;
      elements.phaseValue.textContent = `${signedValue}°`;
      elements.status.textContent = `${laneStatus} · ${visibilityStatus}`;
      elements.status.classList.toggle("is-synchronized", lane.synchronized);
      elements.status.classList.toggle("is-unsynchronized", lane.required && !lane.synchronized);
      elements.input.value = String(lane.phaseOffsetDegrees);
      elements.input.step = String(snapshot.stepDegrees);
      elements.input.setAttribute("aria-valuetext", `${signedValue} degrees`);
      elements.input.disabled = !lane.illuminated;
      elements.decrement.disabled = !lane.illuminated;
      elements.increment.disabled = !lane.illuminated;

      for (const [targetIndex, target] of lane.targets.entries()) {
        const marker = elements.markers.get(target.id);
        const chip = elements.targetChips.get(target.id);
        marker.style.left = `${Math.min(98, Math.max(2, target.phaseDegrees / 360 * 100))}%`;
        marker.style.top = `${((targetIndex + 1) / (lane.targets.length + 1)) * 100}%`;
        marker.classList.toggle("is-synchronized", target.synchronized);
        marker.classList.toggle("is-illuminated", target.illuminated);
        chip.classList.toggle("is-synchronized", target.synchronized);
        chip.classList.toggle("is-unsynchronized", target.required && !target.synchronized);
        chip.classList.toggle("is-illuminated", target.illuminated);
        chip.classList.toggle("is-hidden", !target.illuminated);
      }
    }
  }

  formatPhase(value) {
    return value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "0";
  }

  renderSynchronizationFeedback(snapshot) {
    const feedback = document.querySelector("#sync-feedback");
    const result = snapshot.lastResult;

    feedback.classList.remove("is-success", "is-failure");

    if (!result) {
      feedback.textContent = "Tune every required lane to the shared master beat, then test the array.";
      return;
    }

    if (result.phase === "relay-activation" && result.masterSequenceActive) {
      feedback.classList.add("is-success");
      const sequenceLabel = result.masterSequence
        ?.map((entry) => `${entry.laneName} ${entry.phaseOffsetDegrees > 0 ? "+" : ""}${entry.phaseOffsetDegrees}°`)
        .join(" → ");
      feedback.textContent =
        `All ${result.laneCount} relays are activated. Begin the master sequence: ${sequenceLabel}.`;
      return;
    }

    if (result.success) {
      feedback.classList.add("is-success");
      feedback.textContent = snapshot.bridgeActive
        ? `All ${result.laneCount} required lanes are aligned. Crevasse bridges are active.`
        : `All ${result.laneCount} required lanes are aligned. Crevasse bridges are activating.`;
      return;
    }

    if (result.phase === "master-sequence" && result.masterSequenceViolationLaneId) {
      feedback.classList.add("is-failure");
      const violationName = result.masterSequence.find(
        (entry) => entry.laneId === result.masterSequenceViolationLaneId,
      )?.laneName;
      const expectedEntry = result.masterSequence[result.masterSequenceProgress.length];
      feedback.textContent =
        `${violationName} reached the wrong master phase. Expected ${expectedEntry?.laneName} at ${expectedEntry?.phaseOffsetDegrees}°. Reset that relay and repeat the sequence.`;
      return;
    }

    if (result.phase === "master-sequence") {
      feedback.classList.add("is-failure");
      const expectedEntry = result.masterSequence[result.masterSequenceProgress.length];
      feedback.textContent =
        `Master sequence incomplete. Next target: ${expectedEntry?.laneName} at ${expectedEntry?.phaseOffsetDegrees}°.`;
      return;
    }

    if (!result.sequenceSatisfied) {
      feedback.classList.add("is-failure");
      const sequenceNames = result.synchronizationSequence
        ?.map((laneId) => result.lanes.find((lane) => lane.id === laneId)?.name)
        .filter(Boolean) || [];
      const violationName = result.lanes.find(
        (lane) => lane.id === result.sequenceViolationLaneId,
      )?.name;
      const expectedLaneId = result.synchronizationSequence?.[
        result.sequenceProgress.length
      ];
      const expectedName = result.lanes.find(
        (lane) => lane.id === expectedLaneId,
      )?.name;

      feedback.textContent = violationName
        ? `${violationName} aligned out of order. Expected ${expectedName}. Take that relay out of phase, then restart the sequence: ${sequenceNames.join(" → ")}.`
        : `The relay sequence is incomplete. Next required lane: ${expectedName}. Sequence: ${sequenceNames.join(" → ")}.`;
      return;
    }

    feedback.classList.add("is-failure");
    const unsynchronizedNames = result.lanes
      .filter((lane) => lane.required && !lane.synchronized)
      .map((lane) => lane.name);
    const laneNoun = result.laneCount === 1 ? "lane" : "lanes";
    const synchronizedVerb = result.synchronizedCount === 1 ? "is" : "are";
    feedback.textContent =
      `${result.synchronizedCount} of ${result.laneCount} required ${laneNoun} ` +
      `${synchronizedVerb} within ` +
      `±${result.toleranceDegrees}°. Bridge remains inactive. ${unsynchronizedNames.join(", ")} ` +
      `${unsynchronizedNames.length === 1 ? "is" : "are"} out of phase.`;
  }

  handleMenuClick(event) {
    const actionButton = event.target.closest("[data-menu-action]");

    if (!actionButton) {
      return;
    }

    switch (actionButton.dataset.menuAction) {
      case "play":
        this.setMode("levels");
        this.levelScreen.querySelector(".back-link").focus();
        break;
      case "home":
        this.closePanel(false);
        this.setMode("menu");
        document.querySelector("#menu-play").focus();
        break;
      case "instructions":
      case "settings":
      case "credits":
        this.openPanel(actionButton.dataset.menuAction, actionButton);
        break;
      case "close-panel":
        this.closePanel();
        break;
      case "select-level":
        this.selectLevel(actionButton);
        break;
      case "start":
        if (!this.levelManager?.isUnlocked(this.selectedLevelId)) {
          return;
        }

        this.closePanel(false);
        this.expeditionResult.hidden = true;
        this.setMode("game");
        this.startHandler?.(this.selectedLevelId);
        break;
      case "continue-level": {
        const nextLevelId = this.levelManager?.getNextLevelId(this.gameState.currentLevelId);

        if (nextLevelId && this.levelManager.isUnlocked(nextLevelId)) {
          this.selectedLevelId = nextLevelId;
          this.expeditionResult.hidden = true;
          this.setMode("game");
          this.startHandler?.(nextLevelId);
        }

        break;
      }
      case "retry-level":
        this.requestRestart();
        break;
      case "main-menu":
        this.requestMainMenu();
        break;
      case "levels":
        this.expeditionResult.hidden = true;
        this.selectedLevelId = this.levelManager.getSnapshot().selectedLevelId;
        this.setMode("levels");
        break;
      case "reset-progress":
        this.requestProgressReset();
        break;
      default:
        break;
    }
  }

  selectLevel(selectedCard) {
    const levelId = selectedCard.dataset.levelId;

    if (!this.levelManager.isUnlocked(levelId)) {
      return;
    }

    this.selectedLevelId = this.levelManager.selectLevel(levelId);
    this.renderLevelSelection();
    this.levelGrid.querySelector(`[data-level-id="${levelId}"]`)?.focus();
  }

  renderLevelSelection() {
    if (!this.levelManager) {
      return;
    }

    const progress = this.levelManager.getSnapshot();
    this.levelProgress.textContent =
      `EXPEDITIONS COMPLETED ${progress.completedCount}/${progress.totalCount} · ` +
      `${progress.unlockedCount}/${progress.totalCount} UNLOCKED`;
    this.totalScore.textContent = progress.totalScore.toLocaleString();
    this.totalStars.textContent = `${progress.totalStars}/${progress.maxStars}`;
    this.statisticsTotalScore.textContent =
      `${progress.totalScore.toLocaleString()} points`;
    this.renderStatistics(progress.levels);
    this.levelGrid.replaceChildren();

    for (const level of progress.levels) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card";
      card.dataset.menuAction = "select-level";
      card.dataset.levelId = level.id;
      card.disabled = !level.unlocked;
      card.setAttribute("aria-pressed", String(level.id === this.selectedLevelId));

      if (level.id === this.selectedLevelId) {
        card.classList.add("level-card--selected");
      }

      if (!level.unlocked) {
        card.classList.add("level-card--locked");
      }

      const levelNumber = document.createElement("span");
      levelNumber.className = "level-card__number";
      levelNumber.append(document.createTextNode(
        `${String(level.number).padStart(2, "0")} `,
      ));
      const separator = document.createElement("i");
      levelNumber.append(separator, document.createTextNode(
        level.completed ? "COMPLETE" : level.unlocked ? "UNLOCKED" : "LOCKED",
      ));

      const landscape = document.createElement("span");
      const landscapeVariant = ["", "second", "third", "fourth", "fifth"][level.number - 1];
      landscape.className = `level-card__landscape${landscapeVariant
        ? ` level-card__landscape--${landscapeVariant}`
        : ""}`;
      landscape.setAttribute("aria-hidden", "true");
      landscape.append(document.createElement("span"));

      const difficulty = document.createElement("span");
      difficulty.className = "level-card__difficulty";
      difficulty.textContent = level.difficulty.toUpperCase();

      const name = document.createElement("span");
      name.className = "level-card__name";
      name.textContent = level.name;

      const detail = document.createElement("span");
      detail.className = "level-card__detail";
      detail.textContent = level.description;

      card.append(levelNumber, landscape, difficulty, name, detail);

      if (level.completed) {
        const marker = document.createElement("span");
        marker.className = "level-card__marker";
        marker.setAttribute("aria-hidden", "true");
        marker.textContent = "✓";
        card.append(marker);
      }

      if (level.completed) {
        const stats = document.createElement("span");
        stats.className = "level-card__stats";
        stats.textContent =
          `${this.formatTime(level.stats.completionTimeSeconds)} · ` +
          `${level.stats.score.toLocaleString()} pts · ` +
          `${"★".repeat(level.stats.stars)}${"☆".repeat(3 - level.stats.stars)}`;
        card.append(stats);
      }

      this.levelGrid.append(card);
    }

    const selectedLevel = progress.levels.find((level) =>
      level.id === this.selectedLevelId && level.unlocked,
    );
    this.levelStartButton.disabled = !selectedLevel;

    if (selectedLevel) {
      this.levelFooterName.textContent =
        `${selectedLevel.name.toUpperCase()} · ${selectedLevel.difficulty.toUpperCase()}`;
    }
  }

    renderStatistics(levels) {
      this.statisticsList.replaceChildren();

      for (const level of levels) {
        const row = document.createElement("div");
        row.className = "statistics-row";
        row.dataset.completed = String(level.completed);
        const rank = document.createElement("span");
        rank.className = "statistics-row__rank";
        rank.textContent = String(level.number).padStart(2, "0");
        const name = document.createElement("div");
        name.className = "statistics-row__name";
        const title = document.createElement("strong");
        title.textContent = level.name;
        const status = document.createElement("span");
        status.textContent = level.completed
          ? `${this.formatTime(level.stats.completionTimeSeconds)} · ${level.stats.mistakes} mistakes`
          : level.unlocked ? "UNLOCKED · NO RECORD" : "LOCKED";
        name.append(title, status);
        const score = document.createElement("strong");
        score.className = "statistics-row__score";
        score.textContent = level.completed
          ? level.stats.score.toLocaleString()
          : "—";
        const stars = document.createElement("span");
        stars.className = "statistics-row__stars";
        stars.textContent = level.completed
          ? `${"★".repeat(level.stats.stars)}${"☆".repeat(3 - level.stats.stars)}`
          : "☆☆☆";
        row.append(rank, name, score, stars);
        this.statisticsList.append(row);
      }
    }

    formatTime(seconds) {
      if (!Number.isFinite(seconds)) {
        return "--:--";
      }

      const totalSeconds = Math.floor(seconds);
      const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
      const remainder = (totalSeconds % 60).toString().padStart(2, "0");
      return `${minutes}:${remainder}`;
    }

    requestProgressReset() {
      const confirmed = window.confirm(
        "Reset all expedition progress, unlocked levels, scores and stars?",
      );

      if (confirmed) {
        this.levelManager.resetProgress();
        this.selectedLevelId = this.levelManager.getSnapshot().selectedLevelId;
        this.renderLevelSelection();
      }
    }

  openPanel(name, trigger) {
    this.lastPanelTrigger = trigger;

    for (const page of this.infoPanel.querySelectorAll("[data-info-page]")) {
      page.hidden = page.dataset.infoPage !== name;
    }

    this.infoPanel.querySelector(".info-card").setAttribute("aria-labelledby", `info-title-${name}`);
    this.infoPanel.hidden = false;
    this.infoPanel.querySelector(".info-card__close").focus();
  }

  closePanel(restoreFocus = true) {
    if (this.infoPanel.hidden) {
      return;
    }

    this.infoPanel.hidden = true;

    if (restoreFocus && this.lastPanelTrigger?.isConnected) {
      this.lastPanelTrigger.focus();
    }
  }

  handleSettingChange(event) {
    if (event.target.id === "snow-setting") {
      this.shell.classList.toggle("snowfall-disabled", !event.target.checked);
    }

    if (event.target.id === "glow-setting") {
      this.shell.classList.toggle("glow-disabled", !event.target.checked);
    }
  }

  setMode(mode) {
    this.mode = mode;
    this.mainMenu.hidden = mode !== "menu";
    this.levelScreen.hidden = mode !== "levels";
    this.expeditionResult.hidden = true;

    if (mode === "levels") {
      this.selectedLevelId = this.levelManager.getSnapshot().selectedLevelId;
      this.renderLevelSelection();
    }

    if (mode !== "game") {
      this.closeChronographPanel(false);
    }

    for (const element of document.querySelectorAll("[data-game-ui]")) {
      element.hidden = mode !== "game";
    }
  }

  update(gameState) {
    this.gameState = gameState;

    if (this.mode !== "game") {
      return;
    }

    const isPaused = gameState.status === "paused";
    this.status.textContent = isPaused
      ? "Expedition paused"
      : gameState.status === "completed"
        ? "Expedition complete"
        : gameState.status === "victory"
          ? "Victory"
        : gameState.status === "failed"
          ? "Expedition failed"
          : "Expedition active";
    this.clock.textContent = gameState.chronograph.getDisplayTime();
    this.levelName.textContent = gameState.levelName;
    this.pauseLabel.textContent = isPaused ? "Resume" : "Pause";
    this.pauseButton.setAttribute("aria-pressed", String(isPaused));
    this.pauseOverlay.hidden = !isPaused;
    this.updateHazardStatus(gameState.getHazardSnapshot());
    this.updateSynchronizationWindowStatus(gameState);
    this.updateHud(gameState.getHudSnapshot());
    this.updateExpeditionResult(gameState);
    this.updateTutorialHint(gameState);

    if (!this.chronographPanel.hidden) {
      this.renderChronographPanel();
    }
  }

  updateHud(snapshot) {
      this.levelNumber.textContent =
        `LEVEL ${String(snapshot.levelNumber).padStart(2, "0")}`;
      this.levelName.textContent = snapshot.levelName;
      this.beatPhase.textContent =
        `${Math.floor(snapshot.beatPhaseDegrees).toString().padStart(3, "0")}°`;
      this.beatBpm.textContent =
        `${Math.round(snapshot.beatsPerMinute)} BPM`;
      this.relayProgress.textContent =
        `${snapshot.alignedRelayCount}/${snapshot.requiredRelayCount}`;
      this.renderHudRelayStatus(snapshot.relays);
      this.attempts.textContent = snapshot.mistakeLimit === null
        ? "∞"
        : String(Math.max(0, snapshot.mistakeLimit - snapshot.mistakeCount));
      this.playerPosition.textContent =
        `${snapshot.playerPosition.x}% · ${snapshot.playerPosition.y}%`;

      this.objectiveLabel.textContent = snapshot.objective.label;
      this.objectiveTitle.textContent = snapshot.objective.title;
      this.objectiveText.textContent = snapshot.objective.text;
      const progress = Math.max(0, Math.min(1, snapshot.objective.progress));
      this.objectiveFill.style.transform = `scaleX(${progress})`;
      this.objectiveProgress.textContent = snapshot.objective.progressText;
      this.updateHudNotification(snapshot.notification);
  }

  renderHudRelayStatus(relays) {
      const signature = relays.map((relay) =>
        `${relay.id}:${relay.name}`,
      ).join("|");

      if (signature !== this.hudRelayMarkupSignature) {
        this.hudRelayMarkupSignature = signature;
        this.hudRelayElements.clear();
        this.relayStatus.replaceChildren();

        for (const relay of relays) {
          const row = document.createElement("div");
          row.className = "hud__relay";
          const name = document.createElement("span");
          name.className = "hud__relay-name";
          name.textContent = relay.name;
          const phase = document.createElement("b");
          phase.className = "hud__relay-phase";
          const status = document.createElement("span");
          status.className = "hud__relay-state";
          row.append(name, phase, status);
          this.relayStatus.append(row);
          this.hudRelayElements.set(relay.id, { row, phase, status });
        }
      }

      for (const relay of relays) {
        const elements = this.hudRelayElements.get(relay.id);
        const signedPhase = relay.phaseOffsetDegrees > 0
          ? `+${relay.phaseOffsetDegrees}`
          : relay.phaseOffsetDegrees < 0
            ? `−${Math.abs(relay.phaseOffsetDegrees)}`
            : "0";
        elements.phase.textContent = `${signedPhase}°`;
        elements.status.textContent = relay.synchronized
          ? `ALIGNED · ${relay.illuminated ? "LIGHT" : "SHADOW"}`
          : `OUT · ${relay.illuminated ? "LIGHT" : "SHADOW"}`;
        elements.row.classList.toggle("is-synchronized", relay.synchronized);
        elements.row.classList.toggle("is-illuminated", relay.illuminated);
      }
  }

  updateHudNotification(notification) {
      const signature = notification
        ? `${notification.kind}:${notification.title}:${notification.message}`
        : "";

      if (signature === this.lastHudNotificationSignature) {
        return;
      }

      this.lastHudNotificationSignature = signature;
      this.notification.hidden = !notification;

      if (!notification) {
        return;
      }

      this.notification.dataset.kind = notification.kind;
      this.notificationTitle.textContent = notification.title;
      this.notificationMessage.textContent = notification.message;
  }

  updateExpeditionResult(gameState) {
    if (
      gameState.status !== "completed" &&
      gameState.status !== "victory" &&
      gameState.status !== "failed"
    ) {
      this.expeditionResult.hidden = true;
      return;
    }

    const isComplete = gameState.status === "completed" ||
      gameState.status === "victory";
    const windowExpired = !isComplete &&
      gameState.relayChronograph.isSynchronizationWindowExpired();
    const isTutorial = Boolean(gameState.tutorialGuide);
    const usesExit = isTutorial || gameState.exitRequired;
    const level = this.levelManager.getLevel(gameState.currentLevelId);
    const nextLevelId = this.levelManager.getNextLevelId(gameState.currentLevelId);
    const nextLevel = nextLevelId ? this.levelManager.getLevel(nextLevelId) : null;
    const isVictory = gameState.status === "victory" ||
      (isComplete && level.id === "master-chronograph");
    this.expeditionResult.classList.toggle("is-victory", isVictory);
    this.resultMark.textContent = isVictory ? "✦" : "✳";
    this.resultEyebrow.textContent = isComplete
      ? isVictory
        ? "MASTER CHRONOGRAPH COMPLETE"
        : `LEVEL ${String(level.number).padStart(2, "0")} COMPLETE`
      : windowExpired ? "SYNCHRONIZATION WINDOW CLOSED" : "CHRONOGRAPH RESET REQUIRED";
    this.resultTitle.textContent = isComplete
      ? isVictory
        ? "The summit is yours"
        : usesExit ? `${level.name} complete` : "The bridge is active"
      : windowExpired ? "The sync window closed" : "Chronograph destabilized";
    this.resultMessage.textContent = isComplete
      ? isVictory
        ? "You synchronized all five relays, completed the master sequence, and crossed the final glacier bridge. Glacier Chronograph is complete."
        : isTutorial
        ? nextLevel
          ? `You synchronized the Master Relay and reached the exit. ${nextLevel.name} is unlocked.`
          : "You synchronized the Master Relay and reached the exit. All five expeditions are complete."
        : gameState.exitRequired
          ? nextLevel
            ? `Both relay lanes are synchronized, and you reached the exit. ${nextLevel.name} is unlocked.`
            : "Both relay lanes are synchronized, and you reached the exit. All five expeditions are complete."
        : nextLevel
          ? `${nextLevel.name} is unlocked. Continue the expedition or replay this level.`
          : "All five expeditions are complete. The master chronograph is synchronized."
      : windowExpired
        ? `The ${gameState.relayChronograph.synchronizationWindowSeconds}-second window closed before all required relays aligned. Replay to restart the expedition.`
        : `You used all ${this.relayChronograph.mistakeLimit} synchronization attempts. Replay this level to try again.`;
    this.resultTime.textContent = gameState.chronograph.getDisplayTime();
    const completionStats = gameState.completionSnapshot?.levels
      ?.find((entry) => entry.id === gameState.currentLevelId)?.stats;
    if (isComplete && completionStats) {
      this.resultMessage.textContent +=
        ` Score: ${completionStats.score.toLocaleString()} · ` +
        `${"★".repeat(completionStats.stars)}${"☆".repeat(3 - completionStats.stars)} · ` +
        `${completionStats.mistakes} mistakes.`;
    }
    this.resultTimeContainer.hidden = !isComplete;
    this.resultContinue.hidden = !isComplete || !nextLevel || isVictory;
    this.resultContinue.textContent = nextLevel
      ? `Continue to ${nextLevel.name}`
      : "Expedition complete";
    this.resultContinue.disabled = !nextLevel;
    this.expeditionResult.hidden = false;
  }

  updateTutorialHint(gameState) {
    const snapshot = gameState.getTutorialSnapshot();
    const isVisible = Boolean(
      snapshot && gameState.status === "running" && this.mode === "game",
    );
    this.tutorialHint.hidden = !isVisible;

    if (!isVisible) {
      return;
    }

    const stepText = snapshot.label ||
      `FIELD GUIDE · STEP ${snapshot.progress} OF ${snapshot.total}`;

    if (this.tutorialHintStep.textContent !== stepText) {
      this.tutorialHintStep.textContent = stepText;
    }

    if (this.tutorialHintInstruction.textContent !== snapshot.instruction) {
      this.tutorialHintInstruction.textContent = snapshot.instruction;
    }
  }

  updateHazardStatus(snapshot) {
    const blizzardActive = snapshot.blizzard?.active || false;
    this.hazardStatus.hidden = !snapshot.enabled && !blizzardActive;

    if (snapshot.enabled && snapshot.hazards.some((hazard) => hazard.state === "dangerous")) {
      const dangerousHazard = snapshot.hazards.find((hazard) => hazard.state === "dangerous");
      const crossing = dangerousHazard.bridgeId.split("-")[0].toUpperCase();
      this.hazardStatus.dataset.state = "dangerous";
      this.hazardStatus.textContent = `UNSAFE BRIDGE · ${crossing}`;
      return;
    }

    if (blizzardActive) {
      this.hazardStatus.dataset.state = "warning";
      this.hazardStatus.textContent = "BLIZZARD · VISIBILITY LOW";
      return;
    }

    if (
      Number.isFinite(snapshot.blizzard?.secondsUntilChange) &&
      snapshot.blizzard.secondsUntilChange <= 5
    ) {
      this.hazardStatus.dataset.state = "warning";
      this.hazardStatus.textContent =
        `BLIZZARD IN ${Math.max(1, Math.ceil(snapshot.blizzard.secondsUntilChange))}s`;
      this.hazardStatus.hidden = false;
      return;
    }

    if (snapshot.movingSnow?.length > 0) {
      this.hazardStatus.dataset.state = "warning";
      this.hazardStatus.textContent = `SNOW DRIFTS · ${snapshot.movingSnow.length} MARKED PATHS`;
      this.hazardStatus.hidden = false;
      return;
    }

    if (!snapshot.enabled || snapshot.hazards.length === 0) {
      return;
    }

    const nextHazard = snapshot.hazards.reduce((soonest, hazard) =>
      hazard.secondsUntilDanger < soonest.secondsUntilDanger ? hazard : soonest,
    );
    const crossing = nextHazard.bridgeId.split("-")[0].toUpperCase();
    const seconds = Math.ceil(nextHazard.secondsUntilDanger);
    this.hazardStatus.dataset.state = nextHazard.state === "warning" ? "warning" : "safe";
    this.hazardStatus.textContent = nextHazard.state === "warning"
      ? `SHEAR SOON · ${crossing} ${seconds}s`
      : `SAFE · ${crossing} SHEAR IN ${seconds}s`;
  }

  updateSynchronizationWindowStatus(gameState) {
    const snapshot = gameState.relayChronograph.getSnapshot();
    const isActive = snapshot.synchronizationWindowSeconds !== null &&
      gameState.status === "running" &&
      !snapshot.bridgeActivationRequested;
    const isExpired = snapshot.synchronizationWindowExpired &&
      gameState.status === "failed";
    this.syncWindowStatus.hidden = !isActive && !isExpired;

    if (isExpired) {
      this.syncWindowStatus.textContent = "SYNC WINDOW CLOSED";
      this.syncWindowStatus.classList.add("is-urgent");
      return;
    }

    if (!isActive) {
      this.syncWindowStatus.classList.remove("is-urgent");
      return;
    }

    const remaining = snapshot.synchronizationWindowRemainingSeconds;
    const displayedSeconds = Math.ceil(remaining);
    this.syncWindowStatus.textContent = `SYNC WINDOW · ${displayedSeconds}s`;
    this.syncWindowStatus.classList.toggle("is-urgent", remaining <= 8);
  }
}
