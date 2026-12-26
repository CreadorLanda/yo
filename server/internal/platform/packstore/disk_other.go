//go:build !linux && !darwin

package packstore

import "math"

// freeSpace is not known here: a computer to write code on, and not a server.
func freeSpace(string) (int64, error) { return math.MaxInt64, nil }
