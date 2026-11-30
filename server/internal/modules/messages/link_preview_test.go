package messages

import (
	"context"
	"errors"
	"net"
	"net/http"
	"net/url"
	"testing"
)

type fakePreviewDNS []net.IPAddr

func (f fakePreviewDNS) LookupIPAddr(context.Context, string) ([]net.IPAddr, error) {
	return []net.IPAddr(f), nil
}

func TestValidatePreviewURLRejectsLocalPrivateAndAmbiguousHosts(t *testing.T) {
	for _, raw := range []string{
		"http://localhost/admin",
		"http://printer.local/",
		"http://10.0.0.1/",
		"http://192.168.1.8/",
		"http://[::1]/",
		"http://2130706433/",
		"http://0177.0.0.1/",
		"http://0x7f.0.0.1/",
		"https://user:pass@example.com/",
		"https://example.com:8443/",
	} {
		if got, err := validatePreviewURL(raw); err == nil || got != nil {
			t.Errorf("validatePreviewURL(%q) = %v, %v; want rejected", raw, got, err)
		}
	}
	if got, err := validatePreviewURL("https://example.com/a"); err != nil || got.String() != "https://example.com/a" {
		t.Fatalf("valid URL = %v, %v", got, err)
	}
}

func TestPreviewDNSRejectsAnyPrivateAnswerAndAllowsPublicIPv4AndIPv6(t *testing.T) {
	public := fakePreviewDNS{
		{IP: net.ParseIP("8.8.8.8")},
		{IP: net.ParseIP("2001:4860:4860::8888")},
	}
	if got, err := lookupPublicPreviewIPs(context.Background(), public, "example.com"); err != nil || len(got) != 2 {
		t.Fatalf("public DNS answers = %v, %v", got, err)
	}
	mixed := fakePreviewDNS{
		{IP: net.ParseIP("8.8.8.8")},
		{IP: net.ParseIP("fd00::1")},
	}
	if _, err := lookupPublicPreviewIPs(context.Background(), mixed, "example.com"); err == nil {
		t.Fatal("mixed public/private DNS answers were accepted")
	}
	if isPublicPreviewIP(net.ParseIP("::ffff:127.0.0.1")) {
		t.Fatal("IPv4-mapped loopback address was accepted")
	}
}

func TestPreviewRedirectsAreReturnedWithoutFollowing(t *testing.T) {
	client := previewHTTPClient(fakePreviewDNS{{IP: net.ParseIP("8.8.8.8")}})
	err := client.CheckRedirect(&http.Request{URL: &url.URL{Scheme: "https", Host: "other.example"}}, nil)
	if !errors.Is(err, http.ErrUseLastResponse) {
		t.Fatalf("redirect policy returned %v, want ErrUseLastResponse", err)
	}
}

func TestExtractPreviewMetadata(t *testing.T) {
	html := []byte(`<html><head><title>Fallback title</title><meta property="og:title" content="An &amp; article"><meta name="description" content="Page summary"><meta property="og:site_name" content="Example"></head><body></body></html>`)
	got := extractPreviewMetadata("https://example.com/article", html)
	if got == nil {
		t.Fatal("metadata was not extracted")
	}
	if got.URL != "https://example.com/article" || got.Title != "An & article" || got.Description != "Page summary" || got.Site != "Example" {
		t.Fatalf("metadata = %+v", got)
	}
}
