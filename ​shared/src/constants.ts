export const GAME_CONSTANTS = {
  MAX_PLAYERS: 6,
  MAX_STREAMERS: 1,
  MAX_VIEWERS: 5,
  ROOM_CODE_LENGTH: 6,
  SERVER_TICK_RATE: 20, // 20 Hz simulation
  SERVER_PATCH_RATE: 66, // ~15 Hz network snapshots
  RECONNECT_TIMEOUT_SEC: 30,

  // Arena dimensions (meters)
  ARENA_LENGTH: 32,
  ARENA_WIDTH: 20,
  ARENA_WALL_HEIGHT: 6,

  // Timers (seconds)
  PREP_DURATION_SEC: 60,
  MATCH_DURATION_SEC: 480, // 8 minutes

  // Viewer limits
  MAX_TRAPS_PER_VIEWER: 3,
  MAX_MONSTERS_PER_VIEWER: 2,

  // Punishment Wheel limits
  MIN_WHEEL_ITEMS: 3,
  MAX_WHEEL_ITEMS: 12,
  MAX_WHEEL_TEXT_LENGTH: 48,

  // Streamer base stats
  STREAMER_MAX_HP: 100,
  STREAMER_WALK_SPEED: 5,
  STREAMER_RUN_SPEED: 7,
  SWORD_DAMAGE: 25,
  SWORD_RANGE: 2,
  SWORD_COOLDOWN: 0.8,
  PISTOL_DAMAGE: 20,
  PISTOL_RANGE: 15,
  PISTOL_AMMO: 12,
  PISTOL_RELOAD_SEC: 1.5,
  PISTOL_COOLDOWN: 0.35
} as const;

export const DEFAULT_WHEEL_ITEMS: string[] = [
  "Push-up 15 kali sekarang!",
  "Minum 1 gelas besar air putih",
  "Bicara pakai logat robot selama 2 menit",
  "Joget bebas 20 detik tanpa musik"
];
