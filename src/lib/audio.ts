let lotCountdownAudio: HTMLAudioElement | null = null;

export function getLotCountdownAudio(): HTMLAudioElement {
  if (!lotCountdownAudio) {
    lotCountdownAudio = new Audio('/lot-countdown.mp3');
    lotCountdownAudio.preload = 'auto';
    lotCountdownAudio.playbackRate = 1.38;
  }
  return lotCountdownAudio;
}

export function unlockLotCountdownAudio(): void {
  const audio = getLotCountdownAudio();
  audio.muted = true;
  void audio.play().then(() => {
    audio.pause();
    audio.currentTime = 0;
    audio.muted = false;
  }).catch(() => { audio.muted = false; });
}
