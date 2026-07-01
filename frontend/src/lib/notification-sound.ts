let notificationAudio: HTMLAudioElement | null = null;

const getNotificationAudio = () => {
  if (typeof window === "undefined") {
    return null;
  }

  if (!notificationAudio) {
    notificationAudio = new Audio("/sounds/notification.mp3");
    notificationAudio.preload = "auto";
  }

  return notificationAudio;
};

export const playNotificationSound = async () => {
  const audio = getNotificationAudio();

  if (!audio) {
    return;
  }

  audio.pause();
  audio.currentTime = 0;

  try {
    await audio.play();
  } catch {
    // Ignore autoplay or playback failures silently.
  }
};
