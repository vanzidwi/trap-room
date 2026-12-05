import express from "express";
import cors from "cors";
import { createServer } from "http";
import { Server, matchMaker } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { TrapRoom } from "./rooms/TrapRoom";

const PORT = Number(process.env.PORT || 2567);
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", game: "TRAP ROOM", timestamp: Date.now() });
});

app.get("/api/rooms/:roomCode", async (req, res) => {
  try {
    const code = String(req.params.roomCode || "").trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: "Kode room tidak valid." });
    }

    const rooms = await matchMaker.query({ name: "trap_room" });
    const target = rooms.find((r) => r.metadata?.roomCode === code);

    if (!target) {
      return res.status(404).json({ error: "Room tidak ditemukan atau sudah ditutup." });
    }

    return res.json({
      roomId: target.roomId,
      roomCode: target.metadata.roomCode,
      clients: target.clients,
      maxClients: target.maxClients
    });
  } catch (err) {
    console.error("[API] Error finding room:", err);
    return res.status(500).json({ error: "Gagal mencari room." });
  }
});

const httpServer = createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({
    server: httpServer
  })
});

gameServer.define("trap_room", TrapRoom);

httpServer.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(` TRAP ROOM Authoritative Server running on :${PORT}`);
  console.log(`=================================================`);
});
