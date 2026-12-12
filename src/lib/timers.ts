// 5-second accidental-cancel countdown.
// Call the returned function to CANCEL. onDone fires only if it reaches 0.
export function startSOSCountdown(
  seconds: number,
  onTick: (left: number) => void,
  onDone: () => void
): () => void {
  let left = seconds;
  let cancelled = false;
  onTick(left);
  const id = setInterval(() => {
    if (cancelled) return;
    left -= 1;
    onTick(left);
    if (left <= 0) {
      clearInterval(id);
      onDone();
    }
  }, 1000);
  return () => {
    cancelled = true;
    clearInterval(id);
  };
}

// Safe-journey timer: if confirmArrival() isn't called in time, onExpire() fires.
export function startJourneyTimer(
  minutes: number,
  onTick: (secondsLeft: number) => void,
  onExpire: () => void
): { confirmArrival: () => void } {
  const end = Date.now() + minutes * 60_000;
  let done = false;
  const id = setInterval(() => {
    if (done) return;
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    onTick(left);
    if (left <= 0) {
      done = true;
      clearInterval(id);
      onExpire();
    }
  }, 1000);
  return {
    confirmArrival: () => {
      done = true;
      clearInterval(id);
    },
  };
}

// Simulated offline SMS payload
export function buildSmsFallback(lat: number, lng: number, userName: string, battery?: number) {
  const link = `https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)}`;
  return `SOS from ${userName}! Last known location: ${link}${battery != null ? ` Battery: ${battery}%` : ''}`;
}