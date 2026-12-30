// Live updates for one match. The server pushes the whole scoreboard after every ball.
import { io } from "socket.io-client";
import axiosInstance from "./axiosConfig";

// "http://localhost:3000/api" -> "http://localhost:3000"
export const apiOrigin = () => {
  try {
    return new URL(axiosInstance.defaults.baseURL).origin;
  } catch {
    return window.location.origin;
  }
};

/**
 * Join the room of a match and call onScoreboard with every update.
 * onStatus("connected" | "disconnected") lets a screen show a connection light.
 * Returns a function that leaves again.
 */
export function watchMatch(matchId, { onScoreboard, onStatus, onOverlay } = {}) {
  const socket = io(apiOrigin(), { transports: ["websocket", "polling"], reconnection: true });
  const join = () => socket.emit("join_match", { matchNo: matchId });

  socket.on("connect", () => {
    join();
    if (onStatus) onStatus("connected");
  });
  socket.on("disconnect", () => onStatus && onStatus("disconnected"));
  socket.on("scoreUpdate", (data) => onScoreboard && onScoreboard(data));
  // the operator changed what the broadcast screen shows
  socket.on("overlayUpdate", (state) => onOverlay && onOverlay(state));
  // after the innings changes the same payload shape arrives wrapped
  socket.on("innings_switched", (p) => p?.liveScoreData && onScoreboard && onScoreboard(p.liveScoreData));

  return () => socket.disconnect();
}

// One shared socket connection for public listing pages so multiple live cards reuse a single WebSocket.
let sharedSocket = null;
let sharedRefCount = 0;

function acquireSharedSocket() {
  if (!sharedSocket) {
    sharedSocket = io(apiOrigin(), { transports: ["websocket", "polling"], reconnection: true });
  }
  sharedRefCount += 1;
  return sharedSocket;
}

function releaseSharedSocket() {
  sharedRefCount = Math.max(0, sharedRefCount - 1);
  if (sharedRefCount === 0 && sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
  }
}

/**
 * Subscribe to live score updates for multiple matches + match start/finish notifications
 * using a single shared Socket.IO connection per browser tab.
 */
export function watchLiveMatches(matchIds = [], { onScoreboard, onLiveChange, onStatus } = {}) {
  const ids = [...new Set(matchIds.map((id) => Number(id)).filter(Boolean))];
  const idSet = new Set(ids);
  const socket = acquireSharedSocket();

  const joinAll = () => {
    socket.emit("join_live_lobby");
    ids.forEach((id) => socket.emit("join_match", { matchNo: id }));
  };

  const handleConnect = () => {
    joinAll();
    if (onStatus) onStatus("connected");
  };
  const handleDisconnect = () => onStatus && onStatus("disconnected");
  const handleScore = (data) => {
    if (!data || !onScoreboard) return;
    if (idSet.size === 0 || idSet.has(Number(data.matchId))) onScoreboard(data);
  };
  const handleInnings = (p) => {
    if (p?.liveScoreData) handleScore(p.liveScoreData);
  };
  const handleLiveChange = (payload) => onLiveChange && onLiveChange(payload);

  socket.on("connect", handleConnect);
  socket.on("disconnect", handleDisconnect);
  socket.on("scoreUpdate", handleScore);
  socket.on("innings_switched", handleInnings);
  socket.on("live_matches_changed", handleLiveChange);

  if (socket.connected) joinAll();

  return () => {
    socket.off("connect", handleConnect);
    socket.off("disconnect", handleDisconnect);
    socket.off("scoreUpdate", handleScore);
    socket.off("innings_switched", handleInnings);
    socket.off("live_matches_changed", handleLiveChange);
    releaseSharedSocket();
  };
}
