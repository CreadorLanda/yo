package messages

import (
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"

	xhtml "golang.org/x/net/html"
)

const maxPreviewPageBytes = 2 << 20

type LinkPreviewResponse struct {
	URL         string `json:"url"`
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
	Site        string `json:"site"`
}

type previewDNS interface {
	LookupIPAddr(context.Context, string) ([]net.IPAddr, error)
}

type systemPreviewDNS struct{}

func (systemPreviewDNS) LookupIPAddr(ctx context.Context, host string) ([]net.IPAddr, error) {
	return net.DefaultResolver.LookupIPAddr(ctx, host)
}

var previewBlockedIPv4Networks = parsePreviewCIDRs([]string{
	"0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16",
	"172.16.0.0/12", "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "192.168.0.0/16",
	"198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/4", "240.0.0.0/4",
})

var previewBlockedIPv6Networks = parsePreviewCIDRs([]string{
	"::/128", "::1/128", "::ffff:0:0/96", "64:ff9b::/96", "100::/64", "2001::/23",
	"2001:db8::/32", "2002::/16", "fc00::/7", "fe80::/10", "ff00::/8",
})

func parsePreviewCIDRs(values []string) []*net.IPNet {
	nets := make([]*net.IPNet, 0, len(values))
	for _, value := range values {
		_, network, err := net.ParseCIDR(value)
		if err == nil {
			nets = append(nets, network)
		}
	}
	return nets
}

func isPublicPreviewIP(ip net.IP) bool {
	if ip == nil {
		return false
	}
	if ipv4 := ip.To4(); ipv4 != nil {
		if !ipv4.IsGlobalUnicast() || ipv4.IsPrivate() || ipv4.IsLoopback() || ipv4.IsLinkLocalUnicast() || ipv4.IsMulticast() {
			return false
		}
		for _, network := range previewBlockedIPv4Networks {
			if network.Contains(ipv4) {
				return false
			}
		}
		return true
	}
	if !ip.IsGlobalUnicast() || ip.IsPrivate() || ip.IsLoopback() || ip.IsLinkLocalUnicast() || ip.IsMulticast() {
		return false
	}
	for _, network := range previewBlockedIPv6Networks {
		if network.Contains(ip) {
			return false
		}
	}
	return true
}

func validatePreviewURL(raw string) (*url.URL, error) {
	if len(raw) == 0 || len(raw) > 2048 {
		return nil, errors.New("invalid preview URL length")
	}
	u, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || u == nil || (u.Scheme != "http" && u.Scheme != "https") || u.User != nil {
		return nil, errors.New("invalid preview URL")
	}
	host := strings.TrimSuffix(strings.ToLower(u.Hostname()), ".")
	if host == "" || strings.HasSuffix(host, ".localhost") || strings.HasSuffix(host, ".local") ||
		strings.HasSuffix(host, ".internal") || strings.HasSuffix(host, ".lan") ||
		strings.HasSuffix(host, ".home.arpa") || strings.HasSuffix(host, ".test") ||
		strings.HasSuffix(host, ".invalid") || host == "localhost" {
		return nil, errors.New("local preview host")
	}
	port := u.Port()
	if port != "" && port != "80" && port != "443" {
		return nil, errors.New("unsafe preview port")
	}
	if ip := net.ParseIP(host); ip != nil {
		if !isPublicPreviewIP(ip) {
			return nil, errors.New("private preview address")
		}
	} else if strings.Contains(host, "%") || looksLikeAmbiguousIPv4(host) || !strings.Contains(host, ".") {
		return nil, errors.New("non-public preview host")
	}
	u.Scheme = strings.ToLower(u.Scheme)
	u.Host = strings.ToLower(u.Host)
	return u, nil
}

// URL parsers differ on legacy numeric IPv4 forms (single decimal, octal and
// hexadecimal labels). Refuse hosts made only of numeric/base-prefixed labels
// so none can be interpreted as loopback by a different resolver.
func looksLikeAmbiguousIPv4(host string) bool {
	parts := strings.Split(host, ".")
	if len(parts) == 0 || len(parts) > 4 {
		return false
	}
	for _, part := range parts {
		if part == "" {
			return false
		}
		if allPreviewDigits(part) {
			continue
		}
		if strings.HasPrefix(part, "0x") || strings.HasPrefix(part, "0X") {
			for _, r := range part[2:] {
				if !((r >= '0' && r <= '9') || (r >= 'a' && r <= 'f') || (r >= 'A' && r <= 'F')) {
					return false
				}
			}
			continue
		}
		return false
	}
	return true
}

func allPreviewDigits(value string) bool {
	for _, r := range value {
		if r < '0' || r > '9' {
			return false
		}
	}
	return value != ""
}

func lookupPublicPreviewIPs(ctx context.Context, resolver previewDNS, host string) ([]net.IPAddr, error) {
	if ip := net.ParseIP(host); ip != nil {
		if !isPublicPreviewIP(ip) {
			return nil, errors.New("private preview address")
		}
		return []net.IPAddr{{IP: ip}}, nil
	}
	ips, err := resolver.LookupIPAddr(ctx, host)
	if err != nil || len(ips) == 0 {
		return nil, errors.New("preview host did not resolve")
	}
	for _, addr := range ips {
		if !isPublicPreviewIP(addr.IP) {
			return nil, errors.New("preview host resolves to a private address")
		}
	}
	return ips, nil
}

func rejectPreviewRedirect(_ *http.Request, _ []*http.Request) error {
	return http.ErrUseLastResponse
}

func previewHTTPClient(resolver previewDNS) *http.Client {
	dialer := &net.Dialer{Timeout: 3 * time.Second, KeepAlive: 30 * time.Second}
	transport := &http.Transport{
		Proxy:               nil,
		DisableCompression:  true,
		TLSHandshakeTimeout: 3 * time.Second,
		DialContext: func(ctx context.Context, network, address string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(address)
			if err != nil {
				return nil, err
			}
			ips, err := lookupPublicPreviewIPs(ctx, resolver, host)
			if err != nil {
				return nil, err
			}
			var lastErr error
			for _, addr := range ips {
				pinned := net.JoinHostPort(addr.IP.String(), port)
				conn, err := dialer.DialContext(ctx, network, pinned)
				if err == nil {
					return conn, nil
				}
				lastErr = err
			}
			return nil, lastErr
		},
	}
	return &http.Client{
		Transport:     transport,
		Timeout:       6 * time.Second,
		CheckRedirect: rejectPreviewRedirect,
	}
}

func fetchLinkPreview(ctx context.Context, rawURL string) (*LinkPreviewResponse, error) {
	u, err := validatePreviewURL(rawURL)
	if err != nil {
		return nil, nil
	}
	requestURL := u.String()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, requestURL, nil)
	if err != nil {
		return nil, nil
	}
	req.Header.Set("Accept", "text/html,application/xhtml+xml;q=0.9")
	req.Header.Set("Accept-Encoding", "identity")
	req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; ZwoSocial-LinkPreview/1.0)")
	client := previewHTTPClient(systemPreviewDNS{})
	defer client.CloseIdleConnections()
	resp, err := client.Do(req)
	if err != nil {
		return nil, nil
	}
	defer resp.Body.Close()
	if resp.StatusCode < http.StatusOK || resp.StatusCode >= http.StatusMultipleChoices {
		return nil, nil
	}
	contentType := strings.ToLower(resp.Header.Get("Content-Type"))
	if contentType != "" && !strings.Contains(contentType, "text/html") && !strings.Contains(contentType, "application/xhtml") {
		return nil, nil
	}
	if resp.ContentLength > maxPreviewPageBytes {
		return nil, nil
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxPreviewPageBytes+1))
	if err != nil || len(body) > maxPreviewPageBytes {
		return nil, nil
	}
	return extractPreviewMetadata(requestURL, body), nil
}

func extractPreviewMetadata(pageURL string, body []byte) *LinkPreviewResponse {
	root, err := xhtml.Parse(strings.NewReader(string(body)))
	if err != nil {
		return nil
	}
	meta := make(map[string]string)
	var htmlTitle string
	var walkHead func(*xhtml.Node, bool)
	walkHead = func(node *xhtml.Node, inHead bool) {
		if node.Type == xhtml.ElementNode && node.Data == "head" {
			inHead = true
		}
		if inHead && node.Type == xhtml.ElementNode {
			switch node.Data {
			case "meta":
				key, content := "", ""
				for _, attr := range node.Attr {
					switch strings.ToLower(attr.Key) {
					case "property", "name", "itemprop":
						if key == "" {
							key = strings.ToLower(attr.Val)
						}
					case "content":
						content = attr.Val
					}
				}
				if key != "" && content != "" {
					if _, exists := meta[key]; !exists {
						meta[key] = content
					}
				}
			case "title":
				if node.FirstChild != nil {
					htmlTitle = node.FirstChild.Data
				}
			}
		}
		for child := node.FirstChild; child != nil; child = child.NextSibling {
			walkHead(child, inHead)
		}
	}
	walkHead(root, false)
	title := firstPreviewMeta(meta, "og:title", "twitter:title")
	if title == "" {
		title = htmlTitle
	}
	title = strings.TrimSpace(title)
	title = clipPreviewText(title, 200)
	if title == "" {
		return nil
	}
	description := clipPreviewText(firstPreviewMeta(meta, "og:description", "twitter:description", "description"), 300)
	site := clipPreviewText(firstPreviewMeta(meta, "og:site_name"), 80)
	if site == "" {
		if u, err := url.Parse(pageURL); err == nil {
			site = strings.TrimPrefix(u.Hostname(), "www.")
		}
	}
	return &LinkPreviewResponse{URL: pageURL, Title: title, Description: description, Site: site}
}

func firstPreviewMeta(meta map[string]string, keys ...string) string {
	for _, key := range keys {
		if value := meta[key]; value != "" {
			return value
		}
	}
	return ""
}

func clipPreviewText(value string, maxRunes int) string {
	value = strings.Join(strings.Fields(value), " ")
	runes := []rune(value)
	if len(runes) > maxRunes {
		return string(runes[:maxRunes-1]) + "…"
	}
	return value
}
