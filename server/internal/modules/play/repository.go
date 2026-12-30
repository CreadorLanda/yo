package play

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/platform/contacts"
)

type Repository struct{ db *pgxpool.Pool }

func NewRepository(db *pgxpool.Pool) *Repository { return &Repository{db: db} }

// querier is a pool or a transaction.
type querier interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// texts is a list of ids as a query argument. The pool sends statements
// unprepared, so the driver never learns that the array holds uuids.
func texts(ids []uuid.UUID) []string {
	out := make([]string, 0, len(ids))
	for _, id := range ids {
		out = append(out, id.String())
	}
	return out
}

// friends is a SQL condition: the two have an accepted direct chat. It is what
// "someone I know" means everywhere in this module; sharing a group with a
// thousand people is not knowing them.
func friends(a, b string) string {
	return `EXISTS (
		SELECT 1 FROM chats fc
		JOIN chat_participants fa ON fa.chat_id = fc.id AND fa.user_id = ` + a + `
		JOIN chat_participants fb ON fb.chat_id = fc.id AND fb.user_id = ` + b + `
		WHERE fc.type = 'direct' AND NOT fc.is_self AND fc.status = 'active')`
}

// apart is a SQL condition: a block either way, or a no-contact period after
// a report, keeps these two from being put together.
func apart(a, b string) string {
	return `(EXISTS (
		SELECT 1 FROM blocks bl
		WHERE (bl.blocker_id = ` + a + ` AND bl.blocked_id = ` + b + `)
		   OR (bl.blocker_id = ` + b + ` AND bl.blocked_id = ` + a + `))
	OR EXISTS (
		SELECT 1 FROM contact_cooldowns cd
		WHERE cd.user_low = LEAST(` + a + `, ` + b + `) AND cd.user_high = GREATEST(` + a + `, ` + b + `)
		  AND cd.until > NOW()))`
}

const tableColumns = `t.id, t.host_id, t.game, t.access, t.origin, t.chat_id, t.place_id, t.status, t.state, t.options,
	t.version, t.deadline, t.created_at, t.closed_at, t.web_build, t.web_name, t.web_seats, t.web_channel, t.web_by, t.players`

func scanTable(row pgx.Row) (Table, error) {
	var t Table
	var build, name *string
	var seats *int
	var channel, by string
	err := row.Scan(&t.ID, &t.HostID, &t.Game, &t.Access, &t.Origin, &t.ChatID, &t.PlaceID, &t.Status, &t.State, &t.Options,
		&t.Version, &t.Deadline, &t.CreatedAt, &t.ClosedAt, &build, &name, &seats, &channel, &by, &t.Players)
	if errors.Is(err, pgx.ErrNoRows) {
		return Table{}, ErrNoTable
	}
	if err != nil {
		return Table{}, fmt.Errorf("read table: %w", err)
	}
	if build != nil && name != nil && seats != nil {
		t.Web = &Web{ID: strings.TrimPrefix(t.Game, webPrefix), Build: *build, Name: *name, Seats: *seats, Channel: channel, By: by}
	}
	return t, nil
}

func (r *Repository) Get(ctx context.Context, id uuid.UUID) (Table, error) {
	return scanTable(r.db.QueryRow(ctx, `SELECT `+tableColumns+` FROM play_tables t WHERE t.id = $1`, id))
}

// seated reads who is at a table, in playing order, without their names.
func seated(ctx context.Context, q querier, id uuid.UUID) ([]Person, error) {
	return scanSeated(q.Query(ctx, seatedSQL, id))
}

const seatedSQL = `
	SELECT user_id, seat, wins, media_ok, ready, watching FROM play_people
	WHERE table_id = $1 AND left_at IS NULL ORDER BY seat, joined_at, user_id`

func scanSeated(rows pgx.Rows, err error) ([]Person, error) {
	if err != nil {
		return nil, fmt.Errorf("people at table: %w", err)
	}
	defer rows.Close()
	out := []Person{}
	for rows.Next() {
		var p Person
		if err := rows.Scan(&p.UserID, &p.Seat, &p.Wins, &p.MediaOK, &p.Ready, &p.Watching); err != nil {
			return nil, fmt.Errorf("scan person: %w", err)
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// PeopleFor is who is at these tables as one viewer may see them: a photo
// hidden from the viewer comes back empty.
func (r *Repository) PeopleFor(ctx context.Context, viewer uuid.UUID, ids ...uuid.UUID) (map[uuid.UUID][]Person, error) {
	seen, err := scanPeople(r.db.Query(ctx, peopleFor, texts(ids), texts([]uuid.UUID{viewer})))
	if err != nil {
		return nil, err
	}
	out := make(map[uuid.UUID][]Person, len(ids))
	for _, p := range seen {
		out[p.table] = append(out[p.table], p.Person)
	}
	return out, nil
}

// One statement for everyone who looks: planning it takes longer than running
// it, and there are four people at some tables.
var peopleFor = `
	SELECT v.id, p.table_id, p.user_id, COALESCE(NULLIF(u.display_name, ''), u.username, ''), COALESCE(u.username, ''),
	       ` + contacts.Avatar("u", "v.id") + `, p.seat, p.wins, p.media_ok, p.ready, p.watching,
	       ` + friends("p.user_id", "v.id") + `
	FROM unnest($2::uuid[]) AS v(id) CROSS JOIN play_people p JOIN users u ON u.id = p.user_id
	WHERE p.table_id = ANY($1::uuid[]) AND p.left_at IS NULL
	ORDER BY p.seat, p.joined_at, p.user_id`

// seenPerson is someone at a table as one viewer may see them.
type seenPerson struct {
	Person
	viewer, table uuid.UUID
}

func scanPeople(rows pgx.Rows, err error) ([]seenPerson, error) {
	if err != nil {
		return nil, fmt.Errorf("people for viewer: %w", err)
	}
	defer rows.Close()
	var out []seenPerson
	for rows.Next() {
		var p seenPerson
		if err := rows.Scan(&p.viewer, &p.table, &p.UserID, &p.Name, &p.Username, &p.Avatar, &p.Seat, &p.Wins,
			&p.MediaOK, &p.Ready, &p.Watching, &p.Friend); err != nil {
			return nil, fmt.Errorf("scan person: %w", err)
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// askers is who is waiting for the host's answer, first come first.
var askers = `
	SELECT q.user_id, COALESCE(NULLIF(u.display_name, ''), u.username, ''), COALESCE(u.username, ''),
	       ` + contacts.Avatar("u", "$2::uuid") + `
	FROM play_requests q JOIN users u ON u.id = q.user_id
	WHERE q.table_id = $1 AND q.status = 'pending' ORDER BY q.created_at LIMIT 20`

func scanAskers(rows pgx.Rows, err error) ([]Asker, error) {
	if err != nil {
		return nil, fmt.Errorf("askers: %w", err)
	}
	defer rows.Close()
	out := []Asker{}
	for rows.Next() {
		var a Asker
		if err := rows.Scan(&a.UserID, &a.Name, &a.Username, &a.Avatar); err != nil {
			return nil, fmt.Errorf("scan asker: %w", err)
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

// look is what one person sees around a table: who is there, who asks to come
// in when the answer is theirs to give, and whether its chat is one of theirs.
type look struct {
	People []Person
	Askers []Asker
	InChat bool
}

// Look asks for everyone in one trip: the database is a machine away, and a
// move is shown to the whole table.
func (r *Repository) Look(ctx context.Context, t Table, viewers ...uuid.UUID) ([]look, error) {
	if len(viewers) == 0 {
		return nil, nil
	}
	answers := func(v uuid.UUID) bool { return v == t.HostID && !t.Origin.placed() }
	b := &pgx.Batch{}
	b.Queue(peopleFor, texts([]uuid.UUID{t.ID}), texts(viewers))
	for _, v := range viewers {
		if answers(v) {
			b.Queue(askers, t.ID, v)
		}
		if t.ofChat() {
			b.Queue(inChat, *t.ChatID, v)
		}
	}
	res := r.db.SendBatch(ctx, b)
	defer res.Close() //nolint:errcheck
	seen, err := scanPeople(res.Query())
	if err != nil {
		return nil, err
	}
	out := make([]look, len(viewers))
	for _, p := range seen {
		i := slices.Index(viewers, p.viewer)
		out[i].People = append(out[i].People, p.Person)
	}
	for i, v := range viewers {
		out[i].Askers = []Asker{}
		if answers(v) {
			if out[i].Askers, err = scanAskers(res.Query()); err != nil {
				return nil, err
			}
		}
		if t.ofChat() {
			if err := res.QueryRow().Scan(&out[i].InChat); err != nil {
				return nil, fmt.Errorf("in chat: %w", err)
			}
		}
	}
	return out, nil
}

// TableTx is a table held for a change. Everything that touches a table goes
// through one, so two moves sent at once are played one after the other.
type TableTx struct {
	tx     queryExecer
	T      Table
	People []Person
	// kept is how each seat is written down now.
	kept map[uuid.UUID]Person
}

// queryExecer is a connection with a transaction open on it.
type queryExecer interface {
	querier
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

// Change locks a table, lets fn alter it, and saves it with the next version.
// An error from fn saves nothing. The table comes back as saved.
//
// It is two trips to the database and not one for each statement: the
// transaction opens with the questions, and closes with what is written. The
// table is held for no longer than the way there and back.
func (r *Repository) Change(ctx context.Context, id uuid.UUID, fn func(*TableTx) error) (*TableTx, error) {
	conn, err := r.db.Acquire(ctx)
	if err != nil {
		return nil, fmt.Errorf("change table: %w", err)
	}
	// A connection given back with its transaction still open is thrown away.
	defer conn.Release()
	saved := false
	defer func() {
		if saved || conn.Conn().IsClosed() {
			return
		}
		ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 5*time.Second)
		defer cancel()
		conn.Exec(ctx, `ROLLBACK`) //nolint:errcheck
	}()
	tt, err := hold(ctx, conn.Conn(), id)
	if err != nil {
		return nil, err
	}
	if err := fn(tt); err != nil {
		return nil, err
	}
	if err := tt.save(ctx, conn.Conn()); err != nil {
		return nil, err
	}
	saved = true
	return tt, nil
}

// hold opens the transaction and reads the table, which nobody else can change
// until it closes.
func hold(ctx context.Context, conn *pgx.Conn, id uuid.UUID) (*TableTx, error) {
	b := &pgx.Batch{}
	b.Queue(`BEGIN`)
	b.Queue(`SELECT `+tableColumns+` FROM play_tables t WHERE t.id = $1 AND t.closed_at IS NULL FOR UPDATE`, id)
	b.Queue(seatedSQL, id)
	res := conn.SendBatch(ctx, b)
	defer res.Close() //nolint:errcheck
	if _, err := res.Exec(); err != nil {
		return nil, fmt.Errorf("change table: %w", err)
	}
	t, err := scanTable(res.QueryRow())
	if err != nil {
		return nil, err
	}
	people, err := scanSeated(res.Query())
	if err != nil {
		return nil, err
	}
	if err := res.Close(); err != nil {
		return nil, fmt.Errorf("change table: %w", err)
	}
	tt := &TableTx{tx: conn, T: t, People: people, kept: make(map[uuid.UUID]Person, len(people))}
	for _, p := range people {
		tt.kept[p.UserID] = p
	}
	return tt, nil
}

// save writes down the table, and the seats that changed, and closes the
// transaction.
func (tt *TableTx) save(ctx context.Context, conn *pgx.Conn) error {
	tt.T.Version++
	b := &pgx.Batch{}
	b.Queue(`
		UPDATE play_tables SET host_id = $2, game = $3, access = $4, status = $5, state = $6::jsonb,
		       version = $7, deadline = $8, closed_at = $9, options = $10::jsonb, players = $11::text::uuid[]
		WHERE id = $1`,
		tt.T.ID, tt.T.HostID, tt.T.Game, tt.T.Access, tt.T.Status, jsonOrNil(tt.T.State),
		tt.T.Version, tt.T.Deadline, tt.T.ClosedAt, jsonOrNil(tt.T.Options), uuidList(tt.T.Players))
	for _, p := range tt.People {
		if was, ok := tt.kept[p.UserID]; ok && was == p {
			continue
		}
		b.Queue(`
			INSERT INTO play_people (table_id, user_id, seat, wins, media_ok, ready, watching)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
			ON CONFLICT (table_id, user_id) DO UPDATE
			SET seat = EXCLUDED.seat, wins = EXCLUDED.wins, media_ok = EXCLUDED.media_ok, ready = EXCLUDED.ready,
			    watching = EXCLUDED.watching,
			    joined_at = CASE WHEN play_people.left_at IS NULL THEN play_people.joined_at ELSE NOW() END,
			    last_seen_at = CASE WHEN play_people.left_at IS NULL THEN play_people.last_seen_at ELSE NOW() END,
			    left_at = NULL`,
			tt.T.ID, p.UserID, p.Seat, p.Wins, p.MediaOK, p.Ready, p.Watching)
	}
	b.Queue(`COMMIT`)
	res := conn.SendBatch(ctx, b)
	defer res.Close() //nolint:errcheck
	for range b.Len() - 1 {
		if _, err := res.Exec(); err != nil {
			return fmt.Errorf("save table: %w", err)
		}
	}
	// A transaction that has failed answers a commit with a rollback, and no error.
	if tag, err := res.Exec(); err != nil {
		return fmt.Errorf("save table: %w", err)
	} else if tag.String() != "COMMIT" {
		return fmt.Errorf("save table: %w", pgx.ErrTxCommitRollback)
	}
	if err := res.Close(); err != nil {
		return fmt.Errorf("save table: %w", err)
	}
	return nil
}

// uuidList is some ids as Postgres writes a list, which goes as text whatever way
// the pool sends its queries.
func uuidList(ids []uuid.UUID) string {
	all := make([]string, len(ids))
	for i, id := range ids {
		all[i] = id.String()
	}
	return "{" + strings.Join(all, ",") + "}"
}

func (tt *TableTx) find(user uuid.UUID) *Person {
	for i := range tt.People {
		if tt.People[i].UserID == user {
			return &tt.People[i]
		}
	}
	return nil
}

func (tt *TableTx) ids() []uuid.UUID {
	out := make([]uuid.UUID, 0, len(tt.People))
	for _, p := range tt.People {
		out = append(out, p.UserID)
	}
	return out
}

func (tt *TableTx) lastSeat() int {
	last := -1
	for _, p := range tt.People {
		last = max(last, p.Seat)
	}
	return last
}

func (tt *TableTx) sit(user uuid.UUID, mediaOK bool) {
	tt.People = append(tt.People, Person{UserID: user, Seat: tt.lastSeat() + 1, MediaOK: mediaOK})
}

// arrange seats people in this order, whoever is not in it after them.
func (tt *TableTx) arrange(order []string) {
	place := func(p Person) int {
		if i := slices.Index(order, p.UserID.String()); i >= 0 {
			return i
		}
		return len(order)
	}
	slices.SortStableFunc(tt.People, func(a, b Person) int { return place(a) - place(b) })
	for i := range tt.People {
		tt.People[i].Seat = i
	}
}

// remove takes someone from the table. A kicked person may not come back.
func (tt *TableTx) remove(ctx context.Context, user uuid.UUID, kicked bool) error {
	keep := tt.People[:0:0]
	for _, p := range tt.People {
		if p.UserID != user {
			keep = append(keep, p)
		}
	}
	tt.People = keep
	delete(tt.kept, user)
	_, err := tt.tx.Exec(ctx, `
		UPDATE play_people SET left_at = NOW(), ready = FALSE,
		       kicked_at = CASE WHEN $3 THEN NOW() ELSE kicked_at END
		WHERE table_id = $1 AND user_id = $2`, tt.T.ID, user, kicked)
	if err != nil {
		return fmt.Errorf("leave table: %w", err)
	}
	return nil
}

// standing is everything that decides whether someone may sit down.
type standing struct {
	Friend, Invited, InChat bool
	// Apart: a block or no-contact period with anyone at the table.
	Apart, Kicked bool
	Request       string
}

// known: may sit down whatever the table's access is. The host's friends are
// not of a table that belongs to a chat they are not in. `OpenFor` says the
// same in SQL.
func (s standing) known(t Table) bool {
	return s.Invited || s.InChat || s.Request == "accepted" || (s.Friend && !t.chatOnly())
}

func standingOf(ctx context.Context, q querier, t Table, user uuid.UUID) (standing, error) {
	var s standing
	err := q.QueryRow(ctx, `
		SELECT `+friends("$2::uuid", "$3::uuid")+`,
		       EXISTS (SELECT 1 FROM play_invites WHERE table_id = $1 AND user_id = $3),
		       EXISTS (SELECT 1 FROM chat_participants WHERE chat_id = $4 AND user_id = $3),
		       `+apart("$2::uuid", "$3::uuid")+` OR EXISTS (
		         SELECT 1 FROM play_people o WHERE o.table_id = $1 AND o.left_at IS NULL AND o.user_id <> $3
		           AND `+apart("o.user_id", "$3::uuid")+`),
		       EXISTS (SELECT 1 FROM play_people WHERE table_id = $1 AND user_id = $3 AND kicked_at IS NOT NULL),
		       COALESCE((SELECT status FROM play_requests WHERE table_id = $1 AND user_id = $3), '')`,
		t.ID, t.HostID, user, t.ChatID,
	).Scan(&s.Friend, &s.Invited, &s.InChat, &s.Apart, &s.Kicked, &s.Request)
	if err != nil {
		return s, fmt.Errorf("standing at table: %w", err)
	}
	return s, nil
}

// Create opens a table with these people at it, the first of them its host.
func (r *Repository) Create(ctx context.Context, t Table, people []Person) (uuid.UUID, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return uuid.Nil, fmt.Errorf("create table: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	id, err := create(ctx, tx, t, people)
	if err != nil {
		return uuid.Nil, err
	}
	if err := tx.Commit(ctx); err != nil {
		return uuid.Nil, fmt.Errorf("create table: %w", err)
	}
	return id, nil
}

func create(ctx context.Context, tx pgx.Tx, t Table, people []Person) (uuid.UUID, error) {
	var id uuid.UUID
	var build, name, seats any
	var channel, by string
	if t.Web != nil {
		build, name, seats, channel, by = t.Web.Build, t.Web.Name, t.Web.Seats, t.Web.Channel, t.Web.By
	}
	err := tx.QueryRow(ctx, `
		INSERT INTO play_tables (host_id, game, access, origin, chat_id, place_id, status, state, deadline, web_build, web_name, web_seats, web_channel, web_by, players)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13, $14, $15::text::uuid[])
		ON CONFLICT (place_id) WHERE closed_at IS NULL AND place_id IS NOT NULL DO NOTHING
		RETURNING id`,
		t.HostID, t.Game, t.Access, t.Origin, t.ChatID, t.PlaceID, t.Status, jsonOrNil(t.State), t.Deadline, build, name, seats, channel, by, uuidList(t.Players)).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return uuid.Nil, errPlaceTaken
	}
	if err != nil {
		return uuid.Nil, fmt.Errorf("create table: %w", err)
	}
	for i, p := range people {
		if _, err := tx.Exec(ctx,
			`INSERT INTO play_people (table_id, user_id, seat, media_ok) VALUES ($1, $2, $3, $4)`,
			id, p.UserID, i, p.MediaOK); err != nil {
			return uuid.Nil, fmt.Errorf("seat person: %w", err)
		}
	}
	return id, nil
}

// errPlaceTaken: the call or live already has a game.
var errPlaceTaken = errors.New("place taken")

// AtPlace is the open table of a call or a live.
func (r *Repository) AtPlace(ctx context.Context, place uuid.UUID) (Table, error) {
	return scanTable(r.db.QueryRow(ctx,
		`SELECT `+tableColumns+` FROM play_tables t WHERE t.place_id = $1 AND t.closed_at IS NULL`, place))
}

// InChatTables is the open tables of a chat, the fullest first, so people who
// tap a card together end up together.
func (r *Repository) InChatTables(ctx context.Context, chat uuid.UUID) ([]Table, error) {
	return r.tables(ctx, `
		SELECT `+tableColumns+` FROM play_tables t
		WHERE t.chat_id = $1 AND t.closed_at IS NULL AND t.origin = 'table'
		ORDER BY (SELECT COUNT(*) FROM play_people p WHERE p.table_id = t.id AND p.left_at IS NULL) DESC, t.created_at
		LIMIT 10`, chat)
}

const inChat = `
	SELECT EXISTS (SELECT 1 FROM chat_participants p JOIN chats c ON c.id = p.chat_id
	               WHERE p.chat_id = $1 AND p.user_id = $2 AND c.status = 'active')`

// InChat: this person is in this chat, and the chat is active.
func (r *Repository) InChat(ctx context.Context, chat, user uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, inChat, chat, user).Scan(&ok)
	if err != nil {
		return false, fmt.Errorf("in chat: %w", err)
	}
	return ok, nil
}

// MayTalk: this person is in this chat, and nothing keeps them from talking to
// whoever else is. In a group, a block between two of its members does not shut
// one of them out, as in its calls.
func (r *Repository) MayTalk(ctx context.Context, chat, user uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT EXISTS (
		  SELECT 1 FROM chat_participants p JOIN chats c ON c.id = p.chat_id
		  WHERE p.chat_id = $1 AND p.user_id = $2 AND c.status = 'active' AND NOT c.is_self
		    AND (c.type = 'group' OR (c.type = 'direct' AND NOT EXISTS (
		      SELECT 1 FROM chat_participants o
		      WHERE o.chat_id = $1 AND o.user_id <> $2 AND `+apart("o.user_id", "$2::uuid")+`))))`, chat, user).Scan(&ok)
	if err != nil {
		return false, fmt.Errorf("may talk in chat: %w", err)
	}
	return ok, nil
}

// ChatPeople is the members of an active chat.
func (r *Repository) ChatPeople(ctx context.Context, chat uuid.UUID) ([]uuid.UUID, error) {
	return r.uuids(ctx, `
		SELECT p.user_id FROM chat_participants p JOIN chats c ON c.id = p.chat_id
		WHERE p.chat_id = $1 AND c.status = 'active'`, chat)
}

// ReturnTo is the table to offer a way back to, nil when there is none, and
// whether its game runs in a page. One in a call or a live is reached through it.
func (r *Repository) ReturnTo(ctx context.Context, user uuid.UUID) (at *uuid.UUID, web bool, err error) {
	err = r.db.QueryRow(ctx, `
		SELECT p.table_id, t.web_build IS NOT NULL FROM play_people p JOIN play_tables t ON t.id = p.table_id
		WHERE p.user_id = $1 AND p.left_at IS NULL AND t.closed_at IS NULL AND t.place_id IS NULL
		ORDER BY p.joined_at DESC LIMIT 1`, user).Scan(&at, &web)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, false, nil
	}
	if err != nil {
		return nil, false, fmt.Errorf("table to return to: %w", err)
	}
	return at, web, nil
}

// TablesOf is the tables this person is at, normally none or one.
func (r *Repository) TablesOf(ctx context.Context, user uuid.UUID) ([]uuid.UUID, error) {
	return r.uuids(ctx, `
		SELECT p.table_id FROM play_people p JOIN play_tables t ON t.id = p.table_id
		WHERE p.user_id = $1 AND p.left_at IS NULL AND t.closed_at IS NULL
		ORDER BY p.joined_at DESC`, user)
}

func (r *Repository) uuids(ctx context.Context, sql string, args ...any) ([]uuid.UUID, error) {
	rows, err := r.db.Query(ctx, sql, args...)
	if err != nil {
		return nil, fmt.Errorf("list ids: %w", err)
	}
	out, err := pgx.CollectRows(rows, pgx.RowTo[uuid.UUID])
	if err != nil {
		return nil, fmt.Errorf("list ids: %w", err)
	}
	return out, nil
}

// OpenFor lists the tables this person could sit at or ask to: their friends'
// first, then the ones open to anyone.
func (r *Repository) OpenFor(ctx context.Context, user uuid.UUID) ([]Table, error) {
	return r.tables(ctx, `
		SELECT `+tableColumns+` FROM play_tables t
		CROSS JOIN LATERAL (SELECT ((`+friends("t.host_id", "$1::uuid")+` AND NOT (t.chat_id IS NOT NULL AND t.access = 'friends'))
			OR EXISTS (SELECT 1 FROM play_invites i WHERE i.table_id = t.id AND i.user_id = $1)
			OR EXISTS (SELECT 1 FROM play_requests r WHERE r.table_id = t.id AND r.user_id = $1 AND r.status = 'accepted')
			OR EXISTS (SELECT 1 FROM chat_participants cp WHERE cp.chat_id = t.chat_id AND cp.user_id = $1)) AS known) k
		WHERE t.closed_at IS NULL AND t.origin = 'table'
		  AND (k.known OR t.access <> 'friends')
		  AND EXISTS (SELECT 1 FROM play_people p WHERE p.table_id = t.id AND p.left_at IS NULL)
		  AND NOT EXISTS (SELECT 1 FROM play_people p WHERE p.table_id = t.id AND p.user_id = $1
		                  AND (p.left_at IS NULL OR p.kicked_at IS NOT NULL))
		  AND NOT `+apart("t.host_id", "$1::uuid")+`
		ORDER BY k.known DESC, (t.status = 'playing'), t.created_at DESC
		LIMIT 30`, user)
}

func (r *Repository) tables(ctx context.Context, sql string, args ...any) ([]Table, error) {
	rows, err := r.db.Query(ctx, sql, args...)
	if err != nil {
		return nil, fmt.Errorf("open tables: %w", err)
	}
	defer rows.Close()
	out := []Table{}
	for rows.Next() {
		t, err := scanTable(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, t)
	}
	return out, rows.Err()
}

// Counts is how many people play and look for each game now.
func (r *Repository) Counts(ctx context.Context) (active, waiting map[string]int, err error) {
	rows, err := r.db.Query(ctx, `
		SELECT game, SUM(playing)::int, SUM(waiting)::int FROM (
			SELECT t.game, COUNT(*) AS playing, 0 AS waiting
			FROM play_people p JOIN play_tables t ON t.id = p.table_id
			WHERE p.left_at IS NULL AND t.closed_at IS NULL GROUP BY t.game
			UNION ALL
			SELECT game, 0, COUNT(*) FROM play_queue
			WHERE table_id IS NULL AND last_seen_at > NOW() - make_interval(secs => $1) GROUP BY game
		) x GROUP BY game`, queueFresh.Seconds())
	if err != nil {
		return nil, nil, fmt.Errorf("count players: %w", err)
	}
	defer rows.Close()
	active, waiting = map[string]int{}, map[string]int{}
	for rows.Next() {
		var game string
		var a, w int
		if err := rows.Scan(&game, &a, &w); err != nil {
			return nil, nil, fmt.Errorf("scan counts: %w", err)
		}
		active[game], waiting[game] = a+w, w
	}
	return active, waiting, rows.Err()
}

func (r *Repository) Favorites(ctx context.Context, user uuid.UUID) (map[string]bool, error) {
	rows, err := r.db.Query(ctx, `SELECT game FROM play_favorites WHERE user_id = $1`, user)
	if err != nil {
		return nil, fmt.Errorf("favourites: %w", err)
	}
	games, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return nil, fmt.Errorf("favourites: %w", err)
	}
	out := map[string]bool{}
	for _, g := range games {
		out[g] = true
	}
	return out, nil
}

func (r *Repository) SetFavorite(ctx context.Context, user uuid.UUID, game string, on bool) error {
	sql := `DELETE FROM play_favorites WHERE user_id = $1 AND game = $2`
	if on {
		sql = `INSERT INTO play_favorites (user_id, game) VALUES ($1, $2) ON CONFLICT DO NOTHING`
	}
	if _, err := r.db.Exec(ctx, sql, user, game); err != nil {
		return fmt.Errorf("set favourite: %w", err)
	}
	return nil
}

func (r *Repository) Settings(ctx context.Context, user uuid.UUID) (Settings, error) {
	s := Settings{NotifyFriends: true, Ranking: RankFriends}
	err := r.db.QueryRow(ctx, `
		SELECT notify_friends, notify_anyone, strangers_ok_at IS NOT NULL, ranking FROM play_settings WHERE user_id = $1`, user).
		Scan(&s.NotifyFriends, &s.NotifyAnyone, &s.StrangersOK, &s.Ranking)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return s, fmt.Errorf("play settings: %w", err)
	}
	return s, nil
}

func (r *Repository) PatchSettings(ctx context.Context, user uuid.UUID, p SettingsPatch) (Settings, error) {
	if _, err := r.db.Exec(ctx, `
		INSERT INTO play_settings (user_id, notify_friends, notify_anyone, strangers_ok_at, ranking)
		VALUES ($1, COALESCE($2, TRUE), COALESCE($3, FALSE), CASE WHEN $4 THEN NOW() END, COALESCE($5, 'friends'))
		ON CONFLICT (user_id) DO UPDATE SET
			notify_friends = COALESCE($2, play_settings.notify_friends),
			notify_anyone = COALESCE($3, play_settings.notify_anyone),
			ranking = COALESCE($5, play_settings.ranking),
			strangers_ok_at = CASE WHEN $4 IS NULL THEN play_settings.strangers_ok_at
			                       WHEN $4 THEN COALESCE(play_settings.strangers_ok_at, NOW()) END`,
		user, p.NotifyFriends, p.NotifyAnyone, p.StrangersOK, p.Ranking); err != nil {
		return Settings{}, fmt.Errorf("save play settings: %w", err)
	}
	return r.Settings(ctx, user)
}

// Ask records a request to sit down. asked is false when it was already there.
func (r *Repository) Ask(ctx context.Context, id, user uuid.UUID) (asked bool, err error) {
	tag, err := r.db.Exec(ctx, `
		INSERT INTO play_requests (table_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, id, user)
	if err != nil {
		return false, fmt.Errorf("ask to join: %w", err)
	}
	return tag.RowsAffected() > 0, nil
}

func (tt *TableTx) answer(ctx context.Context, user uuid.UUID, accept bool) error {
	status := "declined"
	if accept {
		status = "accepted"
	}
	tag, err := tt.tx.Exec(ctx, `
		UPDATE play_requests SET status = $3 WHERE table_id = $1 AND user_id = $2 AND status = 'pending'`,
		tt.T.ID, user, status)
	if err != nil {
		return fmt.Errorf("answer request: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotAtTable
	}
	return nil
}

// Invite records invitations and returns who was newly invited: only people
// the inviter knows.
func (r *Repository) Invite(ctx context.Context, id, by uuid.UUID, users []uuid.UUID) ([]uuid.UUID, error) {
	return r.uuids(ctx, `
		INSERT INTO play_invites (table_id, user_id, invited_by)
		SELECT $1, u.id, $2 FROM users u
		WHERE u.id <> $2 AND u.kind = 'person'
		  AND u.id = ANY($3::uuid[]) AND `+friends("u.id", "$2::uuid")+`
		  AND NOT `+apart("u.id", "$2::uuid")+`
		  AND NOT EXISTS (SELECT 1 FROM play_people p WHERE p.table_id = $1 AND p.user_id = u.id
		                  AND (p.left_at IS NULL OR p.kicked_at IS NOT NULL))
		LIMIT $4
		ON CONFLICT DO NOTHING RETURNING user_id`, id, by, texts(users), MaxInvites)
}

func (r *Repository) Heartbeat(ctx context.Context, id, user uuid.UUID) (int64, error) {
	var version int64
	err := r.db.QueryRow(ctx, `
		UPDATE play_people p SET last_seen_at = NOW() FROM play_tables t
		WHERE p.table_id = $1 AND p.user_id = $2 AND p.left_at IS NULL
		  AND t.id = p.table_id AND t.closed_at IS NULL
		RETURNING t.version`, id, user).Scan(&version)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, ErrNotAtTable
	}
	if err != nil {
		return 0, fmt.Errorf("heartbeat: %w", err)
	}
	return version, nil
}

type seatRef struct{ TableID, UserID uuid.UUID }

// Stale is who has not been heard from since the limit.
func (r *Repository) Stale(ctx context.Context, limit time.Duration) ([]seatRef, error) {
	rows, err := r.db.Query(ctx, `
		SELECT p.table_id, p.user_id FROM play_people p JOIN play_tables t ON t.id = p.table_id
		WHERE p.left_at IS NULL AND t.closed_at IS NULL
		  AND p.last_seen_at < NOW() - make_interval(secs => $1) LIMIT 200`, limit.Seconds())
	if err != nil {
		return nil, fmt.Errorf("stale people: %w", err)
	}
	return pgx.CollectRows(rows, pgx.RowToStructByPos[seatRef])
}

// Late is the tables whose player is out of time.
func (r *Repository) Late(ctx context.Context) ([]uuid.UUID, error) {
	return r.uuids(ctx, `
		SELECT id FROM play_tables
		WHERE closed_at IS NULL AND status = 'playing' AND deadline < NOW() LIMIT 200`)
}

// Prune drops what nobody will ask about again: abandoned searches, old skips
// and the games of tables that closed, whose hands are nobody's business.
func (r *Repository) Prune(ctx context.Context) error {
	for _, sql := range []string{
		`DELETE FROM play_queue WHERE last_seen_at < NOW() - INTERVAL '2 minutes'`,
		`DELETE FROM play_skips WHERE until < NOW()`,
		`UPDATE play_tables SET state = NULL WHERE closed_at < NOW() - INTERVAL '1 hour' AND state IS NOT NULL`,
	} {
		if _, err := r.db.Exec(ctx, sql); err != nil {
			return fmt.Errorf("prune play: %w", err)
		}
	}
	return nil
}

func (r *Repository) Skip(ctx context.Context, user, other uuid.UUID, d time.Duration) error {
	if _, err := r.db.Exec(ctx, `
		INSERT INTO play_skips (user_id, other_id, until) VALUES ($1, $2, NOW() + make_interval(secs => $3))
		ON CONFLICT (user_id, other_id) DO UPDATE SET until = GREATEST(play_skips.until, EXCLUDED.until)`,
		user, other, d.Seconds()); err != nil {
		return fmt.Errorf("skip: %w", err)
	}
	return nil
}

// WereTogether: both sat at this table, now or before.
func (r *Repository) WereTogether(ctx context.Context, id, a, b uuid.UUID) (bool, error) {
	var ok bool
	err := r.db.QueryRow(ctx, `
		SELECT COUNT(*) = 2 FROM play_people WHERE table_id = $1 AND user_id = ANY($2::uuid[])`,
		id, texts([]uuid.UUID{a, b})).Scan(&ok)
	if err != nil {
		return false, fmt.Errorf("were together: %w", err)
	}
	return ok, nil
}

func (r *Repository) Report(ctx context.Context, id, by, about uuid.UUID, reason, note string) error {
	if _, err := r.db.Exec(ctx, `
		INSERT INTO play_reports (table_id, reporter_id, reported_id, reason, note) VALUES ($1, $2, $3, $4, $5)`,
		id, by, about, reason, note); err != nil {
		return fmt.Errorf("report: %w", err)
	}
	return nil
}

// found is the outcome of one look at the queue.
type found struct {
	TableID uuid.UUID
	Partner uuid.UUID
	// New: this person has just started looking.
	New     bool
	Waiting int
}

// FindMatch looks for someone who wants the same game, or puts this person in
// the queue. start deals the game for the two of them.
//
// One lock for the whole queue: two people pressing "play" together must find
// each other, not both miss and both wait.
func (r *Repository) FindMatch(ctx context.Context, user uuid.UUID, game string,
	start func(players []uuid.UUID) (json.RawMessage, *time.Time, error)) (found, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return found{}, fmt.Errorf("find match: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext('play_queue'))`); err != nil {
		return found{}, fmt.Errorf("lock queue: %w", err)
	}

	var f found
	var mine *uuid.UUID
	var myGame string
	err = tx.QueryRow(ctx, `SELECT game, table_id FROM play_queue WHERE user_id = $1`, user).Scan(&myGame, &mine)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		f.New = true
	case err != nil:
		return found{}, fmt.Errorf("my place in the queue: %w", err)
	}
	if mine != nil {
		// Someone found this person since the last time they asked.
		if _, err := tx.Exec(ctx, `DELETE FROM play_queue WHERE user_id = $1`, user); err != nil {
			return found{}, fmt.Errorf("leave queue: %w", err)
		}
		f.TableID = *mine
		return f, tx.Commit(ctx)
	}

	err = tx.QueryRow(ctx, `
		SELECT q.user_id FROM play_queue q
		WHERE q.game = $2 AND q.user_id <> $1 AND q.table_id IS NULL
		  AND q.last_seen_at > NOW() - make_interval(secs => $3)
		  AND NOT EXISTS (SELECT 1 FROM play_skips s WHERE s.until > NOW()
		        AND ((s.user_id = $1 AND s.other_id = q.user_id) OR (s.user_id = q.user_id AND s.other_id = $1)))
		  AND NOT `+apart("q.user_id", "$1::uuid")+`
		ORDER BY q.created_at LIMIT 1`, user, game, queueFresh.Seconds()).Scan(&f.Partner)
	if err == nil {
		state, deadline, err := start([]uuid.UUID{f.Partner, user})
		if err != nil {
			return found{}, err
		}
		f.TableID, err = create(ctx, tx, Table{
			HostID: f.Partner, Game: game, Access: AccessFriends, Origin: OriginMatch,
			Status: StatusPlaying, State: state, Deadline: deadline,
		}, []Person{{UserID: f.Partner}, {UserID: user}})
		if err != nil {
			return found{}, err
		}
		if _, err := tx.Exec(ctx, `UPDATE play_queue SET table_id = $2 WHERE user_id = $1`, f.Partner, f.TableID); err != nil {
			return found{}, fmt.Errorf("tell partner: %w", err)
		}
		if _, err := tx.Exec(ctx, `DELETE FROM play_queue WHERE user_id = $1`, user); err != nil {
			return found{}, fmt.Errorf("leave queue: %w", err)
		}
		return f, tx.Commit(ctx)
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return found{}, fmt.Errorf("find match: %w", err)
	}

	if _, err := tx.Exec(ctx, `
		INSERT INTO play_queue (user_id, game) VALUES ($1, $2)
		ON CONFLICT (user_id) DO UPDATE SET last_seen_at = NOW(), game = EXCLUDED.game,
			created_at = CASE WHEN play_queue.game = EXCLUDED.game THEN play_queue.created_at ELSE NOW() END`,
		user, game); err != nil {
		return found{}, fmt.Errorf("join queue: %w", err)
	}
	f.New = f.New || myGame != game
	if err := tx.QueryRow(ctx, `
		SELECT COUNT(*) FROM play_queue WHERE game = $1 AND user_id <> $2 AND table_id IS NULL
		  AND last_seen_at > NOW() - make_interval(secs => $3)`, game, user, queueFresh.Seconds()).Scan(&f.Waiting); err != nil {
		return found{}, fmt.Errorf("count queue: %w", err)
	}
	return f, tx.Commit(ctx)
}

// OpenToStrangers are the tables of a game that runs in a page where strangers
// are put together, with a seat for this person and nobody they are kept apart
// from. The fullest first, and of those the one that has waited longest.
func (r *Repository) OpenToStrangers(ctx context.Context, user uuid.UUID, game, build string, seats int) ([]uuid.UUID, error) {
	return r.uuids(ctx, `
		SELECT t.id FROM play_tables t
		JOIN play_people p ON p.table_id = t.id AND p.left_at IS NULL
		WHERE t.game = $2 AND t.web_build = $3 AND t.origin = 'match' AND t.closed_at IS NULL
		GROUP BY t.id
		HAVING COUNT(*) < $4 AND bool_or(p.last_seen_at > NOW() - make_interval(secs => $5))
		   AND NOT bool_or(EXISTS (SELECT 1 FROM play_skips s WHERE s.until > NOW()
		             AND ((s.user_id = $1 AND s.other_id = p.user_id) OR (s.user_id = p.user_id AND s.other_id = $1)))
		        OR `+apart("p.user_id", "$1::uuid")+`)
		ORDER BY COUNT(*) DESC, t.created_at LIMIT 5`, user, game, build, seats, seatFresh.Seconds())
}

func (r *Repository) LeaveQueue(ctx context.Context, user uuid.UUID) error {
	if _, err := r.db.Exec(ctx, `DELETE FROM play_queue WHERE user_id = $1`, user); err != nil {
		return fmt.Errorf("leave queue: %w", err)
	}
	return nil
}

// ClaimNotices picks who to tell that someone wants to play a game, and marks
// them told in the same statement, so two tables opened at once do not both
// buzz the same phone.
//
// Only people who made the game a favourite, who were seen in the last two
// weeks and are not already at a table. Strangers only when the table is open
// to them and they asked to hear about strangers.
func (r *Repository) ClaimNotices(ctx context.Context, about uuid.UUID, game string, toAnyone bool, except uuid.UUID) (people []uuid.UUID, known map[uuid.UUID]bool, err error) {
	rows, err := r.db.Query(ctx, `
		WITH who AS (
			SELECT f.user_id, `+friends("f.user_id", "$1::uuid")+` AS friend
			FROM play_favorites f
			JOIN users u ON u.id = f.user_id
			LEFT JOIN play_settings s ON s.user_id = f.user_id
			WHERE f.game = $2 AND f.user_id <> $1
			  AND COALESCE(u.last_seen_at, NOW()) > NOW() - INTERVAL '14 days'
			  AND (s.last_notice_at IS NULL OR s.last_notice_at < NOW() - make_interval(secs => $4))
			  AND NOT EXISTS (SELECT 1 FROM play_people p JOIN play_tables t ON t.id = p.table_id
			                  WHERE p.user_id = f.user_id AND p.left_at IS NULL AND t.closed_at IS NULL)
			  AND NOT EXISTS (SELECT 1 FROM play_invites i WHERE i.table_id = $6 AND i.user_id = f.user_id)
			  AND NOT `+apart("f.user_id", "$1::uuid")+`
		), picked AS (
			SELECT w.user_id, w.friend FROM who w LEFT JOIN play_settings s ON s.user_id = w.user_id
			WHERE (w.friend AND COALESCE(s.notify_friends, TRUE))
			   OR ($3 AND NOT w.friend AND COALESCE(s.notify_anyone, FALSE) AND s.strangers_ok_at IS NOT NULL)
			ORDER BY w.friend DESC, random() LIMIT $5
		), told AS (
			INSERT INTO play_settings (user_id, last_notice_at) SELECT user_id, NOW() FROM picked
			ON CONFLICT (user_id) DO UPDATE SET last_notice_at = NOW()
		)
		SELECT user_id, friend FROM picked`, about, game, toAnyone, noticeEvery.Seconds(), noticeMax, except)
	if err != nil {
		return nil, nil, fmt.Errorf("claim notices: %w", err)
	}
	defer rows.Close()
	known = map[uuid.UUID]bool{}
	for rows.Next() {
		var id uuid.UUID
		var friend bool
		if err := rows.Scan(&id, &friend); err != nil {
			return nil, nil, fmt.Errorf("scan notice: %w", err)
		}
		people = append(people, id)
		known[id] = friend
	}
	return people, known, rows.Err()
}

// FriendsOf is everyone with an accepted direct chat with this person.
func (r *Repository) FriendsOf(ctx context.Context, user uuid.UUID) ([]uuid.UUID, error) {
	return r.uuids(ctx, `
		SELECT DISTINCT o.user_id FROM chat_participants me
		JOIN chats c ON c.id = me.chat_id AND c.type = 'direct' AND c.status = 'active' AND NOT c.is_self
		JOIN chat_participants o ON o.chat_id = c.id AND o.user_id <> me.user_id
		WHERE me.user_id = $1`, user)
}
