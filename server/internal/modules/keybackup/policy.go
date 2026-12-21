package keybackup

import "time"

const (
	// MaxAttempts wrong PINs, in a row, delete the backup.
	MaxAttempts = 10
	// FreeAttempts wrong PINs cost nothing; every one after starts a wait.
	FreeAttempts = 3
)

// waits[i] is the wait after wrong PIN FreeAttempts+i: a few honest typos are
// free, then each guess costs more than the last, so ten guesses take about
// three weeks instead of seconds.
var waits = []time.Duration{
	time.Hour,
	6 * time.Hour,
	24 * time.Hour,
	3 * 24 * time.Hour,
	7 * 24 * time.Hour,
	7 * 24 * time.Hour,
	7 * 24 * time.Hour,
}

// waitAfter is how long to wait after the given number of wrong PINs in a row.
func waitAfter(failures int) time.Duration {
	if failures < FreeAttempts {
		return 0
	}
	i := failures - FreeAttempts
	if i >= len(waits) {
		return waits[len(waits)-1]
	}
	return waits[i]
}

func attemptsLeft(failures int) int {
	if failures >= MaxAttempts {
		return 0
	}
	return MaxAttempts - failures
}
