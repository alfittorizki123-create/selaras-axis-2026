// Efek suara klik UI dinonaktifkan sesuai preferensi CEO.
export const SOUND_STORAGE_KEY = 'selaras_v2_sfx';

export function isSoundEnabled() {
  return false;
}

export function setSoundEnabled() {
  return false;
}

export function toggleSoundEnabled() {
  return false;
}

export function playSfx() {
  // No-op: suara klik UI dimatikan.
}
