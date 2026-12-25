package play

import (
	"context"
	"sync/atomic"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/CreadorLanda/zwosocial/server/internal/modules/play/engine"
)

// trips counts how often the database is asked and waited for. The database is
// a machine away, so this is what a move costs.
type trips struct{ n atomic.Int32 }

func (c *trips) TraceQueryStart(ctx context.Context, _ *pgx.Conn, d pgx.TraceQueryStartData) context.Context {
	// The pool asks a connection that has been idle whether it is still there.
	if d.SQL != "-- ping" {
		c.n.Add(1)
	}
	return ctx
}
func (c *trips) TraceQueryEnd(context.Context, *pgx.Conn, pgx.TraceQueryEndData) {}
func (c *trips) TraceBatchStart(ctx context.Context, _ *pgx.Conn, _ pgx.TraceBatchStartData) context.Context {
	c.n.Add(1)
	return ctx
}
func (c *trips) TraceBatchQuery(context.Context, *pgx.Conn, pgx.TraceBatchQueryData) {}
func (c *trips) TraceBatchEnd(context.Context, *pgx.Conn, pgx.TraceBatchEndData)     {}

func (e *env) counted() *trips {
	e.t.Helper()
	cfg := e.db.Config()
	c := &trips{}
	cfg.ConnConfig.Tracer = c
	db, err := pgxpool.NewWithConfig(context.Background(), cfg)
	if err != nil {
		e.t.Fatalf("open counted pool: %v", err)
	}
	e.t.Cleanup(db.Close)
	e.svc.repo = NewRepository(db)
	return c
}

// Read, write, and tell everyone: one trip each, whatever the game and however
// many people are at the table.
func TestAMoveIsThreeTripsToTheDatabase(t *testing.T) {
	ctx := context.Background()
	for _, c := range []struct {
		game string
		n    int
	}{{engine.GameChess, 2}, {engine.GameMaka, 4}} {
		t.Run(c.game, func(t *testing.T) {
			e := setup(t)
			people := make([]uuid.UUID, c.n)
			for i := range people {
				people[i] = e.user()
			}
			id := e.open(people[0], c.game, AccessOpen)
			for _, p := range people[1:] {
				_, err := e.svc.Join(ctx, id, p)
				e.ok(err)
			}
			e.ok(e.svc.Start(ctx, id, people[0]))
			up := uuid.MustParse(e.view(id, people[0]).Match.Turn)
			move := `{"type": "draw"}`
			if c.game == engine.GameChess {
				move = `{"type": "move", "from": 52, "to": 36}`
			}
			rows := e.rows(id)
			count := e.counted()
			e.w.forget()
			e.ok(e.svc.Move(ctx, id, up, []byte(move)))
			if n := count.n.Load(); n > 3 {
				t.Errorf("a move took %d trips to the database", n)
			}
			for _, p := range people {
				if !e.w.got(p, "play.table") {
					t.Error("someone at the table was not told")
				}
			}
			if got := e.rows(id); got != rows {
				t.Error("a move wrote down again who sits where, which did not change")
			}
		})
	}
}

// rows is which transaction last wrote each seat of a table.
func (e *env) rows(id uuid.UUID) string {
	e.t.Helper()
	var out string
	if err := e.db.QueryRow(context.Background(), `
		SELECT string_agg(user_id::text || xmin::text, ',' ORDER BY user_id) FROM play_people WHERE table_id = $1`,
		id).Scan(&out); err != nil {
		e.t.Fatal(err)
	}
	return out
}
