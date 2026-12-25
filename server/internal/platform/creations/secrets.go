package creations

import (
	"bytes"
	"fmt"
	"regexp"
)

// secretKinds are the keys that people leave in a folder. Whatever is in a
// package is public the moment it is out. Each begins with letters of its own,
// so looking for one costs little, in a file of any size.
var secretKinds = []struct {
	name  string
	level Level
	begin []byte
	shape *regexp.Regexp
}{
	{"uma chave privada|a private key", Error, []byte("-----BEGIN "), regexp.MustCompile(`^-----BEGIN [A-Z ]{0,20}PRIVATE KEY(?: BLOCK)?-----(?:\\[nr]|\s|["'+,])*[A-Za-z0-9+/=]{40}`)},
	{"uma chave da AWS|an AWS key", Error, []byte("AKIA"), regexp.MustCompile(`^AKIA[0-9A-Z]{16}\b`)},
	{"um token do GitHub|a GitHub token", Error, []byte("ghp_"), regexp.MustCompile(`^ghp_[A-Za-z0-9]{36}\b`)},
	{"um token do GitHub|a GitHub token", Error, []byte("github_pat_"), regexp.MustCompile(`^github_pat_[A-Za-z0-9_]{60,}`)},
	{"um token do GitLab|a GitLab token", Error, []byte("glpat-"), regexp.MustCompile(`^glpat-[A-Za-z0-9_-]{20,}`)},
	{"um token do Slack|a Slack token", Error, []byte("xox"), regexp.MustCompile(`^xox[baprs]-[A-Za-z0-9-]{20,}`)},
	{"uma chave do Stripe|a Stripe key", Error, []byte("sk_live_"), regexp.MustCompile(`^sk_live_[0-9A-Za-z]{20,}`)},
	{"uma chave do Stripe|a Stripe key", Error, []byte("rk_live_"), regexp.MustCompile(`^rk_live_[0-9A-Za-z]{20,}`)},
	{"uma chave da OpenAI|an OpenAI key", Error, []byte("sk-proj-"), regexp.MustCompile(`^sk-proj-[A-Za-z0-9_-]{40,}`)},
	{"uma chave da Anthropic|an Anthropic key", Error, []byte("sk-ant-"), regexp.MustCompile(`^sk-ant-[A-Za-z0-9_-]{40,}`)},
	{"uma chave do SendGrid|a SendGrid key", Error, []byte("SG."), regexp.MustCompile(`^SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}`)},
	{"um token do npm|an npm token", Error, []byte("npm_"), regexp.MustCompile(`^npm_[A-Za-z0-9]{36}\b`)},
	{"um token do Zwo|a Zwo token", Error, []byte("zsb_"), regexp.MustCompile(`^zsb_[A-Za-z0-9_-]{43}`)},
	{"um token do Zwo|a Zwo token", Error, []byte("zwc_"), regexp.MustCompile(`^zwc_[A-Za-z0-9_-]{43}`)},
	// These are made to be seen, and still let somebody spend the quota of whoever owns them.
	{"uma chave da Google|a Google key", Warning, []byte("AIza"), regexp.MustCompile(`^AIza[0-9A-Za-z_-]{35}\b`)},
}

// secrets never says back what it found: a report is kept, and read by others.
func (c *checker) secrets(path string, src []byte) {
	for _, s := range secretKinds {
		for at := 0; ; {
			i := bytes.Index(src[at:], s.begin)
			if i < 0 {
				break
			}
			i += at
			at = i + len(s.begin)
			// In the middle of other letters it is the data of something.
			if i > 0 && isWord(src[i-1]) || !s.shape.Match(src[i:min(len(src), i+300)]) {
				continue
			}
			pt, en, _ := bytes.Cut([]byte(s.name), []byte("|"))
			line := 0
			if kindOfFile(c.kind, path) != packed {
				line = lineAt(src, int64(i))
			}
			c.add(s.level, "secret.key", path, line, Text{fmt.Sprintf("Aqui está %s, e tudo o que está num pacote é público.", pt), fmt.Sprintf("Here is %s, and everything in a package is public.", en)},
				Text{"Apaga-a daqui, e muda-a onde a criaste: já não é segredo se o pacote saiu do teu computador.", "Delete it from here, and change it where you made it: it is no longer a secret if the package left your computer."})
		}
	}
}
