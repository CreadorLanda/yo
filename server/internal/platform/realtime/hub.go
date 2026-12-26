// Package realtime is an in-process WebSocket hub for user-scoped events.
// Multi-node fan-out can later plug Redis pub/sub without changing callers.
package realtime

import (
	"encoding/json"
	"iter"
	"maps"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/rs/zerolog/log"
)

// Event is the envelope pushed to connected clients.
type Event struct {
	Type    string          `json:"type"`
	ChatID  string          `json:"chat_id,omitempty"`
	Payload json.RawMessage `json:"payload,omitempty"`
}

// Hub tracks active WS connections keyed by user id.
type Hub struct {
	mu      sync.RWMutex
	clients map[uuid.UUID]map[*client]struct{}
	// onPresence is told when a user's first socket opens and when their
	// last one closes. Called outside the lock, in its own goroutine.
	onPresence func(userID uuid.UUID, online bool)
}

// SetPresenceHook registers the function told when someone comes online or
// goes offline. Set it before serving.
func (h *Hub) SetPresenceHook(fn func(userID uuid.UUID, online bool)) { h.onPresence = fn }

type client struct {
	userID uuid.UUID
	// deviceID is the device the connection's access token was issued to, so a
	// revoked session can close exactly its own sockets (#590).
	deviceID uuid.UUID
	conn     *websocket.Conn
	send     chan []byte
	hub      *Hub
}

// sendBuffer is how many events may wait for one socket. A chat opened after a
// while acknowledges a page of messages at once, one event each, and a buffer
// smaller than that closed the sender's socket for being slow.
const sendBuffer = 256

// Subprotocol is what a browser asks for beside its token. A browser drops a
// handshake that accepts none of the protocols it offered, and the only other
// one carries the token, which is never sent back.
const Subprotocol = "yo"

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	Subprotocols:    []string{Subprotocol},
	CheckOrigin: func(r *http.Request) bool {
		origin := r.Header.Get("Origin")
		if origin == "" { // native clients do not send Origin
			return true
		}
		u, err := url.Parse(origin)
		if err != nil || u.Host == "" {
			return false
		}
		if u.Host == r.Host {
			return true
		}
		host := strings.Split(u.Host, ":")[0]
		return host == "localhost" || host == "127.0.0.1" || host == "[::1]"
	},
}

func NewHub() *Hub {
	return &Hub{clients: make(map[uuid.UUID]map[*client]struct{})}
}

// Publish sends an event to every open connection for the given users.
func (h *Hub) Publish(userIDs []uuid.UUID, ev Event) {
	h.publish(ev, func(yield func(map[*client]struct{}) bool) {
		for _, uid := range userIDs {
			if !yield(h.clients[uid]) {
				return
			}
		}
	})
}

// PublishAll sends an event to every open connection there is. It is for what
// every phone has to know now, which is little and seldom.
func (h *Hub) PublishAll(typ string, payload any) {
	b, err := json.Marshal(payload)
	if err != nil {
		return
	}
	h.publish(Event{Type: typ, Payload: b}, maps.Values(h.clients))
}

func (h *Hub) publish(ev Event, to iter.Seq[map[*client]struct{}]) {
	raw, err := json.Marshal(ev)
	if err != nil {
		return
	}
	var slow []*client
	h.mu.RLock()
	for clients := range to {
		for c := range clients {
			select {
			case c.send <- raw:
			default:
				slow = append(slow, c)
			}
		}
	}
	h.mu.RUnlock()
	// A client whose buffer is full has missed this event, and nothing would
	// tell it so: its socket stays open and looks fine. Closing it makes the
	// app reconnect and fetch what it missed. unregister needs the write lock,
	// so it runs after the read lock above is released.
	for _, c := range slow {
		log.Warn().Str("user", c.userID.String()).Msg("ws client too slow, closing so it resyncs")
		h.unregister(c)
	}
}

// PublishJSON marshals payload and publishes.
func (h *Hub) PublishJSON(userIDs []uuid.UUID, typ, chatID string, payload any) {
	b, err := json.Marshal(payload)
	if err != nil {
		return
	}
	h.Publish(userIDs, Event{Type: typ, ChatID: chatID, Payload: b})
}

// Online reports whether the user has at least one active socket.
func (h *Hub) Online(userID uuid.UUID) bool {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.clients[userID]) > 0
}

// ServeWS upgrades the HTTP connection and registers the user's device.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request, userID, deviceID uuid.UUID) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Warn().Err(err).Msg("ws upgrade failed")
		return
	}
	c := &client{
		userID:   userID,
		deviceID: deviceID,
		conn:     conn,
		send:     make(chan []byte, sendBuffer),
		hub:      h,
	}
	h.register(c)

	go c.writePump()
	c.readPump()
}

// CloseCodeSessionRevoked is the WebSocket close code sent to a device whose
// session was revoked. The app signs out on it rather than reconnecting.
const CloseCodeSessionRevoked = 4001

// KeepOnly closes the user's connections that belong to a device not in
// `devices`, the devices that still hold a live session. Revoking a session
// kills its refresh family, but its access token stays valid until it
// expires, so without this a revoked device kept receiving events (#590).
// It returns how many connections were closed.
func (h *Hub) KeepOnly(userID uuid.UUID, devices map[uuid.UUID]bool) int {
	h.mu.RLock()
	var stale []*client
	for c := range h.clients[userID] {
		if !devices[c.deviceID] {
			stale = append(stale, c)
		}
	}
	h.mu.RUnlock()
	for _, c := range stale {
		if c.conn != nil {
			_ = c.conn.WriteControl(websocket.CloseMessage,
				websocket.FormatCloseMessage(CloseCodeSessionRevoked, "session_revoked"), time.Now().Add(time.Second))
		}
		h.unregister(c)
	}
	return len(stale)
}

func (h *Hub) register(c *client) {
	h.mu.Lock()
	first := h.clients[c.userID] == nil
	if first {
		h.clients[c.userID] = make(map[*client]struct{})
	}
	h.clients[c.userID][c] = struct{}{}
	h.mu.Unlock()
	if first && h.onPresence != nil {
		go h.onPresence(c.userID, true)
	}
}

func (h *Hub) unregister(c *client) {
	h.mu.Lock()
	last := false
	if set, ok := h.clients[c.userID]; ok {
		if _, present := set[c]; !present {
			h.mu.Unlock()
			return
		}
		delete(set, c)
		if len(set) == 0 {
			delete(h.clients, c.userID)
			last = true
		}
	}
	h.mu.Unlock()
	if last && h.onPresence != nil {
		go h.onPresence(c.userID, false)
	}
	// Channel may already be closed if called twice; recover from panic.
	func() {
		defer func() { _ = recover() }()
		close(c.send)
	}()
	if c.conn != nil {
		_ = c.conn.Close()
	}
}

func (c *client) readPump() {
	defer c.hub.unregister(c)
	c.conn.SetReadLimit(64 << 10)
	_ = c.conn.SetReadDeadline(time.Now().Add(90 * time.Second))
	c.conn.SetPongHandler(func(string) error {
		return c.conn.SetReadDeadline(time.Now().Add(90 * time.Second))
	})
	for {
		// Client→server frames are optional (typing can also be REST).
		// Drain to detect disconnects / pings.
		_, data, err := c.conn.ReadMessage()
		if err != nil {
			return
		}
		// The app's own heartbeat. The protocol pings above cannot be seen
		// from a React Native socket, so the app asks for an answer instead
		// and treats silence as a dead connection.
		if len(data) < 64 && strings.Contains(string(data), `"ping"`) {
			c.trySend([]byte(`{"type":"pong"}`))
		}
	}
}

// trySend queues a frame unless the buffer is full or the client was just
// closed by another goroutine, which closes the channel under us.
func (c *client) trySend(b []byte) {
	defer func() { _ = recover() }()
	select {
	case c.send <- b:
	default:
	}
}

func (c *client) writePump() {
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case msg, ok := <-c.send:
			_ = c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if !ok {
				_ = c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := c.conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		case <-ticker.C:
			_ = c.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
