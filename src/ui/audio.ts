import type { GameEvent } from "../engine/contracts";
/** Original synthesized cues; no downloaded/licensed recordings. One context per arena owner. */
export class ArenaAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private hum: OscillatorNode | null = null;
  private humGain: GainNode | null = null;
  private serial = new Set<string>();
  muted = true;
  volume = 0.4;
  async unlock() {
    if (this.muted) return;
    if (!this.context) {
      this.context = new AudioContext(); this.master = this.context.createGain(); this.master.connect(this.context.destination);
      this.hum = this.context.createOscillator(); this.hum.type = "sine"; this.humGain = this.context.createGain();
      this.humGain.gain.value = 0; this.hum.connect(this.humGain).connect(this.master); this.hum.start();
    }
    this.master!.gain.value = this.muted ? 0 : this.volume;
    await this.context.resume();
  }
  configure(muted: boolean, volume: number) { this.muted = muted; this.volume = Math.max(0, Math.min(1, volume));
    if (this.master) this.master.gain.value = muted ? 0 : this.volume; }
  tone(frequency: number, seconds = 0.08, amount = 0.08) {
    if (!this.context || !this.master || this.muted) return;
    const oscillator = this.context.createOscillator(), envelope = this.context.createGain(), now = this.context.currentTime;
    oscillator.frequency.value = frequency; envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(amount, now + 0.008); envelope.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    oscillator.connect(envelope).connect(this.master); oscillator.start(now); oscillator.stop(now + seconds + 0.01);
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
  }
  update(events: readonly GameEvent[], rpm: number, discharging: boolean, paused: boolean) {
    if (this.context && this.hum && this.humGain) {
      this.hum.frequency.setTargetAtTime(100 + rpm / 70, this.context.currentTime, 0.08);
      this.humGain.gain.setTargetAtTime(!paused && discharging && !this.muted ? 0.035 : 0, this.context.currentTime, 0.04);
    }
    if (paused) return;
    for (const e of events) if (!this.serial.has(e.id)) {
      this.serial.add(e.id);
      if(e.type==='contact'){
       const strong=(e.severity??0)>.5,tip=e.ownSlot==='tip'||e.otherSlot==='tip';
       this.tone(tip?95:strong?140:280,tip?.16:strong?.1:.045,strong?.12:.04);
       if(tip)this.tone(1450,.045,.035);
      }
      if(e.type==='hazard')this.tone(e.reason==='BOMB'?65:190,.18,.1);
      if (e.type === "eliminated") this.tone(e.reason === "burst" ? 100 : 250, 0.22, 0.10);
      if (e.type === "result") { this.tone(523, 0.18); this.tone(784, 0.32, 0.04); }
    }
  }
  reset() { this.serial.clear(); this.silence(); }
  silence() { if (this.context && this.humGain) this.humGain.gain.setTargetAtTime(0, this.context.currentTime, 0.02); }
  dispose() { this.silence(); this.hum?.stop(); this.hum?.disconnect(); this.humGain?.disconnect(); this.master?.disconnect();
    void this.context?.close(); this.context = null; this.master = null; this.hum = null; this.humGain = null; this.serial.clear(); }
}
