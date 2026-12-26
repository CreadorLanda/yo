package creations

import (
	"bufio"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"math"
	"path"
	"slices"
	"strings"
)

// Picture is what the first bytes of an image say of it.
type Picture struct {
	Type          string // "png", "jpeg" or "webp"
	Width, Height int
}

// ErrPicture is for what is not one of the three kinds of image that every
// phone draws.
var ErrPicture = errors.New("not a PNG, JPEG or WebP")

// ReadPicture reads the head of an image and nothing more. What a file is called
// says nothing, and drawing it to find out is what a bad one is waiting for.
func ReadPicture(from io.Reader) (Picture, error) {
	r := bufio.NewReader(from)
	head, _ := r.Peek(30)
	switch {
	case len(head) >= 24 && string(head[:8]) == "\x89PNG\r\n\x1a\n" && string(head[12:16]) == "IHDR":
		return sized("png", int(binary.BigEndian.Uint32(head[16:])), int(binary.BigEndian.Uint32(head[20:])))
	case len(head) >= 4 && head[0] == 0xff && head[1] == 0xd8 && head[2] == 0xff:
		return readJPEG(r)
	case len(head) >= 30 && string(head[:4]) == "RIFF" && string(head[8:12]) == "WEBP":
		switch string(head[12:16]) {
		case "VP8 ":
			if string(head[23:26]) == "\x9d\x01\x2a" {
				return sized("webp", int(binary.LittleEndian.Uint16(head[26:]))&0x3fff, int(binary.LittleEndian.Uint16(head[28:]))&0x3fff)
			}
		case "VP8L":
			if head[20] == 0x2f {
				bits := binary.LittleEndian.Uint32(head[21:])
				return sized("webp", int(bits&0x3fff)+1, int(bits>>14&0x3fff)+1)
			}
		case "VP8X":
			three := func(b []byte) int { return int(b[0]) | int(b[1])<<8 | int(b[2])<<16 }
			return sized("webp", three(head[24:])+1, three(head[27:])+1)
		}
	}
	return Picture{}, ErrPicture
}

func sized(kind string, w, h int) (Picture, error) {
	if w < 1 || h < 1 || w > math.MaxInt32 || h > math.MaxInt32 {
		return Picture{}, ErrPicture
	}
	return Picture{Type: kind, Width: w, Height: h}, nil
}

// readJPEG walks the parts of the file up to the one with the size in it. A photo
// may bring a lot before that.
func readJPEG(r *bufio.Reader) (Picture, error) {
	if _, err := r.Discard(2); err != nil {
		return Picture{}, ErrPicture
	}
	for range 200 {
		b, err := r.ReadByte()
		if err != nil || b != 0xff {
			return Picture{}, ErrPicture
		}
		for b == 0xff {
			if b, err = r.ReadByte(); err != nil {
				return Picture{}, ErrPicture
			}
		}
		if b == 0x01 || b >= 0xd0 && b <= 0xd8 {
			continue
		}
		size := make([]byte, 2)
		if _, err := io.ReadFull(r, size); err != nil {
			return Picture{}, ErrPicture
		}
		length := int(binary.BigEndian.Uint16(size))
		if b >= 0xc0 && b <= 0xcf && b != 0xc4 && b != 0xc8 && b != 0xcc {
			frame := make([]byte, 5)
			if _, err := io.ReadFull(r, frame); err != nil {
				return Picture{}, ErrPicture
			}
			return sized("jpeg", int(binary.BigEndian.Uint16(frame[3:])), int(binary.BigEndian.Uint16(frame[1:])))
		}
		if b == 0xd9 || b == 0xda || length < 2 {
			return Picture{}, ErrPicture
		}
		if _, err := r.Discard(length - 2); err != nil {
			return Picture{}, ErrPicture
		}
	}
	return Picture{}, ErrPicture
}

// picture reads a file that is called an image.
func (c *checker) picture(name string, from io.Reader) {
	p, err := ReadPicture(from)
	if err != nil {
		if level := Error; c.kind != Game || slices.Contains(c.drawn(), name) {
			c.add(level, "picture.kind", name, 0, Text{"Este ficheiro não é uma imagem PNG, JPEG ou WebP, diga o nome o que disser.", "This file is not a PNG, JPEG or WebP picture, whatever its name says."},
				Text{"Abra-o num editor de imagens e exporte-o outra vez.", "Open it in a picture editor and export it again."})
		} else {
			c.add(Hint, "picture.kind", name, 0, Text{"Este ficheiro tem nome de imagem e não é uma.", "This file is called a picture and is none."},
				Text{"Se o seu motor o faz assim, não faz mal.", "If your engine makes it this way, it does no harm."})
		}
		return
	}
	c.pictures[name] = p
	want := strings.TrimPrefix(strings.ToLower(path.Ext(name)), ".")
	if want == "jpg" {
		want = "jpeg"
	}
	if want != p.Type {
		c.add(Warning, "picture.kind", name, 0, Text{fmt.Sprintf("O nome diz %s, e lá dentro está um %s.", want, p.Type), fmt.Sprintf("The name says %s, and inside there is a %s.", want, p.Type)},
			Text{fmt.Sprintf("Mude o fim do nome para .%s.", p.Type), fmt.Sprintf("Change the end of the name to .%s.", p.Type)})
	}
	// Inside a page a picture is the browser's to draw. The others the app draws itself.
	if (c.kind != Game || slices.Contains(c.drawn(), name)) && (p.Width > maxSide || p.Height > maxSide) {
		c.add(Error, "picture.size", name, 0, Text{fmt.Sprintf("Tem %d por %d pontos: num telemóvel barato fecha a app.", p.Width, p.Height), fmt.Sprintf("It is %d by %d pixels: on a cheap phone it closes the app.", p.Width, p.Height)},
			Text{fmt.Sprintf("Encolha-a para %d de lado, no máximo.", maxSide), fmt.Sprintf("Shrink it to %d on a side, at most.", maxSide)})
	}
}

// drawn are the pictures of a game that the app shows by itself.
func (c *checker) drawn() []string {
	if c.manifest == nil {
		return nil
	}
	if c.shown == nil {
		c.shown = append(append([]string{c.manifest.Icon}, c.manifest.Screens...), c.manifest.Covers()...)
	}
	return c.shown
}

// faces looks at the pictures by which people know a creation, once every file
// was seen.
func (c *checker) faces() {
	m := c.manifest
	at := func(field string) int { return c.lines[field] }
	manifest := m.Kind.ManifestPath()
	missing := func(field, name string) bool {
		if name == "" || c.has(name) {
			return false
		}
		c.add(Error, "picture."+field, manifest, at(field), Text{fmt.Sprintf("%q não está no pacote.", name), fmt.Sprintf("%q is not in the package.", name)}, help[field])
		return true
	}
	if !missing("icon", m.Icon) && m.Icon != "" {
		p := c.pictures[m.Icon]
		switch {
		case p.Type == "":
			c.add(Error, "picture.icon", m.Icon, 0, Text{"O ícone não é uma imagem que se consiga ler.", "The icon is not a picture that can be read."}, help["icon"])
		case p.Type == "jpeg":
			c.add(Error, "picture.icon", m.Icon, 0, Text{"O ícone é um JPEG, que não tem transparência e borra os contornos.", "The icon is a JPEG, which has no transparency and blurs the edges."}, help["icon"])
		case p.Width != p.Height:
			c.add(Error, "picture.icon", m.Icon, 0, Text{fmt.Sprintf("O ícone tem %d por %d, e tem de ser quadrado.", p.Width, p.Height), fmt.Sprintf("The icon is %d by %d, and it has to be square.", p.Width, p.Height)}, help["icon"])
		case p.Width < minIcon || p.Width > maxIcon:
			c.add(Error, "picture.icon", m.Icon, 0, Text{fmt.Sprintf("O ícone tem %d pontos de lado.", p.Width), fmt.Sprintf("The icon is %d pixels on a side.", p.Width)}, help["icon"])
		}
		c.heavy(m.Icon, 400<<10)
	}
	for _, s := range m.Screens {
		if !missing("screens", s) && c.pictures[s].Type == "" {
			c.add(Error, "picture.screens", s, 0, Text{"Este ficheiro não é uma imagem que se consiga ler.", "This file is not a picture that can be read."}, help["screens"])
		}
	}
	if m.Kind != Game || m.Cover == "" {
		return
	}
	covers := m.Covers()
	for _, name := range covers {
		if missing("cover", name) {
			if len(covers) > 1 {
				return // the other 25 would say the same
			}
			continue
		}
		p := c.pictures[name]
		if p.Type == "" {
			c.add(Error, "picture.cover", name, 0, Text{"A capa não é uma imagem que se consiga ler.", "The cover is not a picture that can be read."}, help["cover"])
			continue
		}
		shape := float64(p.Width) / float64(p.Height) / (coverWide / coverTall)
		if p.Width < minCover || shape < 0.94 || shape > 1.06 {
			c.add(Error, "picture.cover", name, 0,
				Text{fmt.Sprintf("A capa tem %d por %d. Tem de ser ao alto, de 9 por 19,5, com pelo menos %d de largura.", p.Width, p.Height, minCover),
					fmt.Sprintf("The cover is %d by %d. It has to be tall, 9 by 19.5, and at least %d wide.", p.Width, p.Height, minCover)}, help["cover"])
		}
		c.heavy(name, 1<<20)
	}
}

// heavy is for the pictures that everybody who only passes by downloads.
func (c *checker) heavy(name string, most int64) {
	if size := c.sizes[name]; size > most {
		c.add(Hint, "picture.heavy", name, 0, Text{fmt.Sprintf("Pesa %s, e quem só passa pela galeria já a descarrega.", weight(size)), fmt.Sprintf("It weighs %s, and whoever only passes by in the gallery downloads it.", weight(size))},
			Text{"Exporte-a em WebP: fica igual e pesa muito menos.", "Export it as WebP: it looks the same and weighs far less."})
	}
}

func weight(n int64) string {
	if n >= mb {
		return fmt.Sprintf("%.1f MB", float64(n)/mb)
	}
	return fmt.Sprintf("%d KB", max(1, n>>10))
}
