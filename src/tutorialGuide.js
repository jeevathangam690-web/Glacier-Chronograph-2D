const TUTORIAL_STAGES = [
  {
    id: "approach-relay",
    instruction: "Welcome, explorer. Use WASD or the arrow keys—or click the ice—to approach the glowing Master Relay.",
  },
  {
    id: "open-chronograph",
    instruction: "You found the relay. Open Relay Lanes in the HUD, or click the glowing node to inspect its signal.",
  },
  {
    id: "synchronize-relay",
    instruction: "The master beat pulses once each cycle. The relay is +60° off: press − or Q twice to bring it within ±30°, then test synchronization.",
  },
  {
    id: "bridge-activating",
    instruction: "Signal aligned. The bridge is forming—watch for its blue glow before crossing.",
  },
  {
    id: "cross-bridge",
    instruction: "Cross the glowing bridge, then reach the EXIT beacon on the far shore.",
  },
];

export class TutorialGuide {
  constructor({ relayId }) {
    if (!relayId) {
      throw new TypeError("The tutorial requires a relay target.");
    }

    this.relayId = relayId;
    this.stageIndex = 0;
  }

  update({ player, relayPosition, exitPosition, bridgeActive, worldScale }) {
    const stage = TUTORIAL_STAGES[this.stageIndex]?.id;

    if (
      stage === "approach-relay" &&
      relayPosition &&
      this.distanceBetween(player, relayPosition) <= Math.max(34, worldScale * 0.09)
    ) {
      this.stageIndex = 1;
    } else if (stage === "cross-bridge" && bridgeActive && exitPosition &&
      this.distanceBetween(player, exitPosition) <= Math.max(26, worldScale * 0.045)) {
      this.stageIndex = TUTORIAL_STAGES.length;
    }

    if (this.stage === "bridge-activating" && bridgeActive) {
      this.stageIndex = 4;
    }
  }

  chronographOpened() {
    if (this.stageIndex <= 1) {
      this.stageIndex = 2;
    }
  }

  synchronizationTested(result) {
    if (this.stage === "synchronize-relay" && result.success) {
      this.stageIndex = 3;
    }
  }

  get stage() {
    return TUTORIAL_STAGES[this.stageIndex]?.id || "complete";
  }

  getSnapshot() {
    const step = TUTORIAL_STAGES[this.stageIndex];

    if (!step) {
      return null;
    }

    return {
      stage: step.id,
      progress: this.stageIndex + 1,
      total: TUTORIAL_STAGES.length,
      instruction: step.instruction,
    };
  }

  distanceBetween(first, second) {
    return Math.hypot(first.x - second.x, first.y - second.y);
  }
}
