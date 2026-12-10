export class GameUI {
  constructor() {
    this.shell = document.querySelector(".game-shell");
    this.status = document.querySelector("#game-status");
    this.clock = document.querySelector("#game-clock");
    this.pauseButton = document.querySelector("#pause-button");
    this.pauseLabel = document.querySelector("#pause-label");
    this.pauseOverlay = document.querySelector("#pause-overlay");
    this.resumeButton = document.querySelector("#resume-button");
    this.mainMenu = document.querySelector("#main-menu");
    this.levelScreen = document.querySelector("#level-screen");
    this.infoPanel = document.querySelector("#info-panel");
    this.mode = "menu";
    this.pauseHandler = null;
    this.startHandler = null;
    this.lastPanelTrigger = null;

    this.pauseButton.addEventListener("click", () => this.pauseHandler?.());
    this.resumeButton.addEventListener("click", () => this.pauseHandler?.());
    this.shell.addEventListener("click", (event) => this.handleMenuClick(event));
    this.infoPanel.addEventListener("change", (event) => this.handleSettingChange(event));
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !this.infoPanel.hidden) {
        this.closePanel();
      }
    });
  }

  setPauseHandler(handler) {
    this.pauseHandler = handler;
  }

  setStartHandler(handler) {
    this.startHandler = handler;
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
        this.startHandler?.();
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
    this.pauseLabel.textContent = isPaused ? "Resume" : "Pause";
    this.pauseButton.setAttribute("aria-pressed", String(isPaused));
    this.pauseOverlay.hidden = !isPaused;
  }
}
