export type PlayerRole = "STREAMER" | "VIEWER";

export type GamePhase = "LOBBY" | "PREP" | "PLAYING" | "RESULT";

export type WinnerSide = "NONE" | "STREAMER" | "VIEWERS";

export type StreamerCharacterId = "rookie" | "speedy" | "tanky";

export type WeaponId = "sword" | "pistol";

export type TrapType =
  | "spike"
  | "bear_trap"
  | "swinging_hammer"
  | "explosive_barrel"
  | "fake_floor"
  | "electric_trap";

export type MonsterType = "goblin" | "slime" | "skeleton" | "mini_ogre";

export interface JoinOptions {
  name: string;
  role: PlayerRole;
  roomCode?: string;
}

export interface SelectLoadoutPayload {
  character: StreamerCharacterId;
  weapon: WeaponId;
}

export interface UpdateWheelPayload {
  items: string[];
}

export interface ToggleReadyPayload {
  ready: boolean;
}

export interface ErrorMessagePayload {
  code: string;
  message: string;
}

export const ClientMessages = {
  SELECT_LOADOUT: "SELECT_LOADOUT",
  UPDATE_WHEEL: "UPDATE_WHEEL",
  TOGGLE_READY: "TOGGLE_READY",
  START_MATCH: "START_MATCH",
  RESTART_MATCH: "RESTART_MATCH"
} as const;

export const ServerMessages = {
  ERROR_MSG: "ERROR_MSG",
  MATCH_PHASE_CHANGED: "MATCH_PHASE_CHANGED"
} as const;
