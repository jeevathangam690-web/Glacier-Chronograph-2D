export class GameUI {
  constructor() {
    this.shell = document.querySelector(".game-shell");
    this.status = document.querySelector("#game-status");
    this.clock = document.querySelector("#game-clock");
    this.levelName = document.querySelector(".hud__level-name");
    this.levelFooterName = document.querySelector("#level-footer-name");
    this.pauseButton = document.querySelector("#pause-button");
    this.pauseLabel = document.querySelector("#pause-label");
    this.pauseOverlay = document.querySelector("#pause-overlay");
    this.resumeButton = document.querySelector("#resume-button");
    this.mainMenu = document.querySelector("#main-menu");
    this.levelScreen = document.querySelector("#level-screen");
    this.infoPanel = document.querySelector("#info-panel");
    this.chronographOpenButton = document.querySelector("#chronograph-open");
    this.chronographPanel = document.querySelector("#chronograph-panel");
    this.mode = "menu";
    this.pauseHandler = null;
    this.startHandler = null;
    this.relayChronograph = null;
    this.lastPanelTrigger = null;
    this.selectedLevelId = "blue-expanse";

    this.pauseButton.addEventListener("click", () => this.pauseHandler?.());
    this.resumeButton.addEventListener("click", () => this.pauseHandler?.());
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

  setPauseHandler(handler) {
    this.pauseHandler = handler;
  }

  setStartHandler(handler) {
    this.startHandler = handler;
  }

  setRelayChronograph(relayChronograph) {
    this.relayChronograph = relayChronograph;
  }

  handleChronographClick(event) {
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
      case "adjust":
        this.relayChronograph.adjustPhase(
          actionButton.dataset.relayId,
          Number(actionButton.dataset.steps),
        );
        this.renderChronographPanel();
        break;
      case "select":
        this.relayChronograph.selectRelay(actionButton.dataset.relayId);
        this.renderChronographPanel();
        break;
      case "test":
        this.relayChronograph.testSynchronization();
        this.renderChronographPanel();
        break;
      default:
        break;
    }
  }

  handleChronographInput(event) {
    if (event.target.matches(".relay-phase-input")) {
      this.relayChronograph.setPhaseOffset(
        event.target.dataset.relayId,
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
    this.renderChronographPanel();
    this.chronographPanel.querySelector(".chronograph-panel__close").focus();
  }

  selectRelay(relayId, openPanel = false) {
    this.relayChronograph.selectRelay(relayId);

    if (openPanel) {
      this.chronographPanel.hidden = false;
      this.chronographOpenButton.setAttribute("aria-expanded", "true");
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

    const snapshot = this.relayChronograph.getSnapshot();
    const phase = Math.floor(snapshot.beatPhaseDegrees).toString().padStart(3, "0");
    const intensity = Math.exp(-snapshot.beatProgress * 5);

    document.querySelector("#master-beat-phase").textContent = `${phase}°`;
    document.querySelector("#master-beat-bpm").textContent =
      String(Math.round(snapshot.beatsPerMinute));
    document.querySelector("#master-beat-count").textContent =
      snapshot.beatCount.toString().padStart(3, "0");
    document.querySelector("#master-beat-indicator").style.setProperty(
      "--beat-intensity",
      intensity.toFixed(3),
    );
    document.querySelector("#timeline-runner").style.left =
      `${snapshot.beatProgress * 100}%`;
    document.querySelector("#tolerance-range").value = String(snapshot.toleranceDegrees);
    document.querySelector("#tolerance-value").textContent = `±${snapshot.toleranceDegrees}°`;

    for (const relay of snapshot.relays) {
      const row = this.chronographPanel.querySelector(`[data-relay-row="${relay.id}"]`);
      const value = relay.phaseOffsetDegrees;
      const signedValue = value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : "0";
      const phaseInput = row.querySelector(".relay-phase-input");
      const marker = document.querySelector(`#timeline-marker-${relay.id}`);

      document.querySelector(`#relay-value-${relay.id}`).textContent = `${signedValue}°`;
      phaseInput.value = String(value);
      phaseInput.setAttribute("aria-valuetext", `${signedValue} degrees`);
      marker.style.left = `${Math.min(98, Math.max(2, relay.phaseDegrees / 360 * 100))}%`;
      row.classList.toggle("is-synchronized", relay.synchronized);
      row.classList.toggle("is-selected", relay.id === snapshot.selectedRelayId);
      marker.classList.toggle("is-selected", relay.id === snapshot.selectedRelayId);
      row.querySelector(".relay-row__select").setAttribute(
        "aria-pressed",
        String(relay.id === snapshot.selectedRelayId),
      );
    }

    this.renderSynchronizationFeedback(snapshot);
  }

  renderSynchronizationFeedback(snapshot) {
    const feedback = document.querySelector("#sync-feedback");
    const result = snapshot.lastResult;

    feedback.classList.remove("is-success", "is-failure");

    if (!result) {
      feedback.textContent = "Align each relay pulse with the master beat, then test the array.";
      return;
    }

    if (result.success) {
      feedback.classList.add("is-success");
      feedback.textContent = snapshot.bridgeActive
        ? `All ${result.relayCount} relays are aligned. Crevasse bridges are active.`
        : `All ${result.relayCount} relays are aligned. Crevasse bridges are activating.`;
      return;
    }

    feedback.classList.add("is-failure");
    const unsynchronizedNames = result.relays
      .filter((relay) => relay.required && !relay.synchronized)
      .map((relay) => relay.name);
    feedback.textContent =
      `${result.synchronizedCount} of ${result.relayCount} relays are within ` +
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
        this.closePanel(false);
        this.setMode("game");
        this.startHandler?.(this.selectedLevelId);
        break;
      default:
        break;
    }
  }

  selectLevel(selectedCard) {
    for (const card of this.levelScreen.querySelectorAll("[data-menu-action='select-level']")) {
      const isSelected = card === selectedCard;
      card.classList.toggle("level-card--selected", isSelected);
      card.setAttribute("aria-pressed", String(isSelected));
    }

    this.selectedLevelId = selectedCard.dataset.levelId;
    const levelCards = [...this.levelScreen.querySelectorAll("[data-menu-action='select-level']")];
    const levelNumber = String(levelCards.indexOf(selectedCard) + 1).padStart(2, "0");
    const levelName = selectedCard.querySelector(".level-card__name").textContent;
    this.levelFooterName.textContent = `${levelName.toUpperCase()} · SECTOR ${levelNumber}`;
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

    if (mode !== "game") {
      this.closeChronographPanel(false);
    }

    for (const element of document.querySelectorAll("[data-game-ui]")) {
      element.hidden = mode !== "game";
    }
  }

  update(gameState) {
    if (this.mode !== "game") {
      return;
    }

    const isPaused = gameState.status === "paused";
    this.status.textContent = isPaused ? "Expedition paused" : "Expedition active";
    this.clock.textContent = gameState.chronograph.getDisplayTime();
    this.levelName.textContent = gameState.levelName;
    this.pauseLabel.textContent = isPaused ? "Resume" : "Pause";
    this.pauseButton.setAttribute("aria-pressed", String(isPaused));
    this.pauseOverlay.hidden = !isPaused;

    if (!this.chronographPanel.hidden) {
      this.renderChronographPanel();
    }
  }
}
