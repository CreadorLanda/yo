//go:build linux || darwin

package packstore

import "syscall"

// freeSpace is what this process may still write on the disk that holds dir.
func freeSpace(dir string) (int64, error) {
	var st syscall.Statfs_t
	if err := syscall.Statfs(dir, &st); err != nil {
		return 0, err
	}
	return int64(st.Bavail) * int64(st.Bsize), nil //nolint:unconvert // the two are not the same on every system
}
