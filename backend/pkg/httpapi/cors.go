package httpapi

import (
	"errors"
	"fmt"
	"net/http"
	"strings"
)

// CORS response headers. Access-Control-Allow-Credentials is deliberately
// absent: the API takes a JSON body from a public form and needs no cookie.
const (
	// HeaderAllowOrigin names the single origin the response allows.
	HeaderAllowOrigin = "Access-Control-Allow-Origin"
	// HeaderAllowMethods lists the methods the preflight allows.
	HeaderAllowMethods = "Access-Control-Allow-Methods"
	// HeaderAllowHeaders lists the request headers the preflight allows.
	HeaderAllowHeaders = "Access-Control-Allow-Headers"
	// HeaderVary names the request headers a cache must key on.
	HeaderVary = "Vary"
)

// CORS values of a preflight response.
const (
	// AllowMethods is the method list of a preflight response.
	AllowMethods = "POST, OPTIONS"
	// AllowHeaders is the request header list of a preflight response.
	AllowHeaders = "Content-Type"
)

var (
	// ErrNoOrigins reports an empty origin list.
	ErrNoOrigins = errors.New("no origin is listed")
	// ErrWildcardOrigin reports a list that holds the wildcard origin.
	ErrWildcardOrigin = errors.New("the wildcard origin is not allowed")
)

// wildcardOrigin is the origin value the allowlist refuses.
const wildcardOrigin = "*"

// OriginList is the allowlist of origins the API answers cross-origin requests
// for. One list backs both the preflight response and the header of an actual
// response, so the two cannot disagree.
type OriginList struct {
	allowed map[string]struct{}
}

// NewOriginList parses a comma separated origin list. Entries are trimmed and
// deduplicated, and an empty entry is skipped. A list with no entry returns
// ErrNoOrigins, and a list holding the wildcard returns ErrWildcardOrigin.
func NewOriginList(list string) (OriginList, error) {
	origins := OriginList{allowed: map[string]struct{}{}}

	for _, entry := range strings.Split(list, ",") {
		origin := strings.TrimSpace(entry)
		if origin == "" {
			continue
		}

		if origin == wildcardOrigin {
			return OriginList{}, fmt.Errorf("httpapi.NewOriginList: %w", ErrWildcardOrigin)
		}

		origins.allowed[origin] = struct{}{}
	}

	if len(origins.allowed) == 0 {
		return OriginList{}, fmt.Errorf("httpapi.NewOriginList: %w", ErrNoOrigins)
	}

	return origins, nil
}

// Allows reports whether origin is on the list.
func (l OriginList) Allows(origin string) bool {
	_, ok := l.allowed[strings.TrimSpace(origin)]

	return ok
}

// WriteHeaders writes the CORS response headers for origin, and reports whether
// the origin is on the list. An origin that is not on the list gets no CORS
// header, so a browser withholds the response from the page.
//
// Vary: Origin is written on every response, so a shared cache keys the
// response on the origin it was asked for.
func (l OriginList) WriteHeaders(w http.ResponseWriter, origin string) bool {
	w.Header().Add(HeaderVary, "Origin")

	if !l.Allows(origin) {
		return false
	}

	w.Header().Set(HeaderAllowOrigin, strings.TrimSpace(origin))

	return true
}

// WritePreflightHeaders writes the CORS response headers of a preflight
// response for origin, and reports whether the origin is on the list.
func (l OriginList) WritePreflightHeaders(w http.ResponseWriter, origin string) bool {
	if !l.WriteHeaders(w, origin) {
		return false
	}

	w.Header().Set(HeaderAllowMethods, AllowMethods)
	w.Header().Set(HeaderAllowHeaders, AllowHeaders)

	return true
}
