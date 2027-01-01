// Package stockfish asks a chess engine for a move.
//
// Stockfish is a program of its own (GPL-3), installed beside the API and spoken
// to over its standard input and output, in the protocol every chess engine
// shares (UCI). Without it installed there is nobody to play against, and the
// app does not offer it.
package stockfish

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"io"
	"os/exec"
	"strings"
	"time"
)

const (
	// Thinks is how long it looks at a position. Half a second is short to wait
	// for, and with five times the positions it no longer loses to itself at 100 ms.
	Thinks = 500 * time.Millisecond
	// atOnce is how many games it answers at the same moment. The others wait
	// their turn, which is half a second long.
	atOnce = 2
	// startsIn is the most a program takes to be ready.
	startsIn = 10 * time.Second
	hashMB   = 32
)

// ErrNoMove: the game was over, or the program stopped answering.
var ErrNoMove = errors.New("no move from the engine")

// Engine is the program, kept running between moves.
type Engine struct {
	path string
	free chan *process
}

// Find looks for the program: where it is told, in the PATH, and where Debian and
// Ubuntu put games. Nil when there is none.
func Find(path string) *Engine {
	for _, p := range []string{path, "stockfish", "/usr/games/stockfish"} {
		if p == "" {
			continue
		}
		if found, err := exec.LookPath(p); err == nil {
			e := &Engine{path: found, free: make(chan *process, atOnce)}
			for range atOnce {
				// Started when it is first needed.
				e.free <- nil
			}
			return e
		}
	}
	return nil
}

// Best is its move after these ones from the start of a game, all of them written
// like "e2e4" and "e7e8q".
func (e *Engine) Best(ctx context.Context, moves []string) (string, error) {
	var p *process
	select {
	case p = <-e.free:
	case <-ctx.Done():
		return "", fmt.Errorf("wait for the engine: %w", ctx.Err())
	}
	var err error
	if p == nil {
		if p, err = start(ctx, e.path); err != nil {
			e.free <- nil
			return "", err
		}
	}
	move, err := p.best(ctx, moves)
	if err != nil {
		// Whatever it is still saying is about this position, and the next one deserves better.
		p.stop()
		p = nil
	}
	e.free <- p
	return move, err
}

type process struct {
	cmd   *exec.Cmd
	in    io.WriteCloser
	lines chan string
}

func start(ctx context.Context, path string) (*process, error) {
	// It outlives the request that needed it first.
	cmd := exec.Command(path) //nolint:gosec // the path is the server's own configuration
	in, err := cmd.StdinPipe()
	if err != nil {
		return nil, fmt.Errorf("engine input: %w", err)
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		return nil, fmt.Errorf("engine output: %w", err)
	}
	if err := cmd.Start(); err != nil {
		return nil, fmt.Errorf("start engine: %w", err)
	}
	p := &process{cmd: cmd, in: in, lines: make(chan string, 256)}
	go func() {
		defer close(p.lines)
		for s := bufio.NewScanner(out); s.Scan(); {
			// What it thinks along the way is not asked for, and must not fill the channel.
			if !strings.HasPrefix(s.Text(), "info") {
				p.lines <- s.Text()
			}
		}
	}()
	ctx, cancel := context.WithTimeout(ctx, startsIn)
	defer cancel()
	if err := p.say("uci", "setoption name Threads value 1", fmt.Sprintf("setoption name Hash value %d", hashMB), "isready"); err != nil {
		p.stop()
		return nil, err
	}
	if _, err := p.hear(ctx, "readyok"); err != nil {
		p.stop()
		return nil, err
	}
	return p, nil
}

func (p *process) best(ctx context.Context, moves []string) (string, error) {
	position := "position startpos"
	if len(moves) > 0 {
		position += " moves " + strings.Join(moves, " ")
	}
	if err := p.say(position, fmt.Sprintf("go movetime %d", Thinks.Milliseconds())); err != nil {
		return "", err
	}
	line, err := p.hear(ctx, "bestmove")
	if err != nil {
		return "", err
	}
	f := strings.Fields(line)
	if len(f) < 2 || f[1] == "(none)" {
		return "", ErrNoMove
	}
	return f[1], nil
}

func (p *process) say(lines ...string) error {
	if _, err := io.WriteString(p.in, strings.Join(lines, "\n")+"\n"); err != nil {
		return fmt.Errorf("tell the engine: %w", err)
	}
	return nil
}

func (p *process) hear(ctx context.Context, word string) (string, error) {
	for {
		select {
		case line, ok := <-p.lines:
			if !ok {
				return "", ErrNoMove
			}
			if strings.HasPrefix(line, word) {
				return line, nil
			}
		case <-ctx.Done():
			return "", fmt.Errorf("hear from the engine: %w", ctx.Err())
		}
	}
}

func (p *process) stop() {
	_ = p.in.Close()
	_ = p.cmd.Process.Kill()
	go func() {
		// Nobody reads what is left, and the reader must not wait for them.
		for range p.lines { //nolint:revive // drained on purpose
		}
		_ = p.cmd.Wait()
	}()
}
