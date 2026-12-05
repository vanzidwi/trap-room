import { Schema, MapSchema, ArraySchema, type } from "@colyseus/schema";
import {
  DEFAULT_WHEEL_ITEMS,
  GAME_CONSTANTS,
  GamePhase,
  PlayerRole,
  StreamerCharacterId,
  WeaponId,
  WinnerSide
} from "@trap-room/shared";

export class PlayerState extends Schema {
  @type("string") sessionId: string = "";
  @type("string") name: string = "Player";
  @type("string") role: PlayerRole = "VIEWER";
  @type("boolean") isReady: boolean = false;
  @type("boolean") connected: boolean = true;
}

export class StreamerConfigState extends Schema {
  @type("string") character: StreamerCharacterId = "rookie";
  @type("string") weapon: WeaponId = "sword";
  @type(["string"]) wheelItems = new ArraySchema<string>(...DEFAULT_WHEEL_ITEMS);
  @type("number") wheelResultIndex: number = -1;
}

export class StreamerRuntimeState extends Schema {
  @type("number") hp: number = GAME_CONSTANTS.STREAMER_MAX_HP;
  @type("number") maxHp: number = GAME_CONSTANTS.STREAMER_MAX_HP;
  @type("number") x: number = 0;
  @type("number") y: number = 0;
  @type("number") z: number = -12;
  @type("number") rotationY: number = 0;
  @type("number") ammo: number = GAME_CONSTANTS.PISTOL_AMMO;
  @type("boolean") isReloading: boolean = false;
}

export class TrapRoomState extends Schema {
  @type("string") roomCode: string = "";
  @type("string") hostId: string = "";
  @type("string") gamePhase: GamePhase = "LOBBY";
  @type("number") timer: number = GAME_CONSTANTS.PREP_DURATION_SEC;
  @type("string") winner: WinnerSide = "NONE";

  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type(StreamerConfigState) streamerConfig = new StreamerConfigState();
  @type(StreamerRuntimeState) streamerState = new StreamerRuntimeState();
}
