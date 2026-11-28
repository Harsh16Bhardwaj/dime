let context: AudioContext | undefined;
export function uiSound(kind: "tap" | "buy" = "tap") {
  if (
    localStorage.getItem("spinforge-muted") === "true" ||
    typeof AudioContext === "undefined"
  )
    return;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    const now = context.currentTime;
    for (const [i, hz] of (kind === "buy"
      ? [620, 930, 1240]
      : [480]
    ).entries()) {
      const oscillator = context.createOscillator(),
        gain = context.createGain(),
        start = now + i * 0.055;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(hz, start);
      oscillator.frequency.exponentialRampToValueAtTime(
        hz * 0.8,
        start + 0.075,
      );
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(
        kind === "buy" ? 0.026 : 0.018,
        start + 0.005,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.1);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
    }
  } catch {
    /* Audio is optional. */
  }
}
