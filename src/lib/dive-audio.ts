export type DiveSound = "type" | "erase" | "submit" | "question" | "accepted" | "rejected" | "pass" | "timeout" | "warning" | "enter" | "arrival" | "zone" | "finish";

/** Original, local sound design. One context, bounded voices, no network assets.
 * Constructing this class is safe during SSR; audio only unlocks on a gesture. */
export class DiveAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices = new Set<OscillatorNode>();
  private enabled = false;
  private visible = true;
  private lastType = -Infinity;
  private key = 0;

  constructor(private createContext: () => AudioContext = () => new AudioContext()) {}

  setEnabled(enabled: boolean): boolean {
    try {
      if (enabled) {
        this.context ??= this.createContext();
        if (!this.master) {
          this.master = this.context.createGain();
          this.master.gain.value = .42;
          this.master.connect(this.context.destination);
        }
        void this.context.resume().catch(() => {});
      } else this.silence();
      this.enabled = enabled;
      return true;
    } catch { this.enabled = false; return false; }
  }

  setVisible(visible: boolean) {
    this.visible = visible;
    if (!visible) this.silence();
  }

  private silence() {
    for (const voice of this.voices) { try { voice.stop(); } catch { /* Already ended. */ } }
    this.voices.clear();
  }

  private note(hz: number, at: number, length: number, volume = .1, type: OscillatorType = "triangle", endHz = hz) {
    if (!this.context || !this.master || this.voices.size >= 24) return;
    const oscillator = this.context.createOscillator(), envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hz, at);
    oscillator.frequency.exponentialRampToValueAtTime(endHz, at + length);
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + .005);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + length);
    oscillator.connect(envelope); envelope.connect(this.master);
    this.voices.add(oscillator);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); this.voices.delete(oscillator); };
    oscillator.start(at); oscillator.stop(at + length + .01);
  }

  play(event: DiveSound, points = 0) {
    if (!this.enabled || !this.visible || !this.context) return;
    try {
      if (this.context.state === "suspended") void this.context.resume().catch(() => {});
      const t = this.context.currentTime;
      const notes = (frequencies: number[], interval: number, length: number, volume = .1, type: OscillatorType = "triangle") =>
        frequencies.forEach((hz, i) => this.note(hz, t + i * interval, length, volume, type));
      switch (event) {
        case "type": case "erase": {
          if (t - this.lastType < .045) return;
          this.lastType = t;
          const pitch = [660, 784, 880, 988, 784][this.key++ % 5];
          this.note(event === "erase" ? 330 : pitch, t, .043, .055, "triangle", event === "erase" ? 220 : pitch * .6);
          break;
        }
        case "submit": this.note(392, t, .09, .07, "sine", 587); break;
        case "question": notes([523, 784], .065, .18, .085); this.note(196, t, .19, .035, "sine"); break;
        case "accepted": notes(points >= 85 ? [659, 784, 988, 1318] : [523, 659, 784], .065, .25, .085); break;
        case "rejected": notes([294, 220], .075, .13, .075); break;
        case "pass": notes([392, 330], .09, .18, .07, "sine"); break;
        case "timeout": notes([330, 262, 196], .12, .2, .08, "sine"); break;
        case "warning": notes([440, 440], .18, .09, .06, "sine"); break;
        case "enter": this.note(130, t, .65, .075, "sine", 392); notes([392, 523, 659], .1, .24, .045); break;
        // Keep the familiar descent accent, aligned by the scene's travel clock.
        case "arrival": notes(points >= 85 ? [659, 988] : [440], .075, .2, .043); break;
        case "zone": notes([392, 587], .16, .45, .035, "sine"); break;
        case "finish": notes([523, 659, 784, 1047], .12, .38, .08); break;
      }
    } catch { /* Sound is optional; scoring and camera never depend on Web Audio. */ }
  }

  dispose() {
    this.enabled = false;
    this.silence();
    this.master?.disconnect();
    if (this.context) void this.context.close().catch(() => {});
    this.context = null; this.master = null;
  }
}
