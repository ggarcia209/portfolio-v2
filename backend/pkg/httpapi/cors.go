package httpapi

import (
	"errors"
	"fmt"
	"net/http"
	"net/url"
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
	// HeaderAllowMaxAge names the seconds a browser may reuse a preflight
	// answer.
	HeaderAllowMaxAge = "Access-Control-Max-Age"
	// HeaderVary names the request headers a cache must key on.
	HeaderVary = "Vary"
)

// CORS values of a preflight response.
const (
	// AllowMethods is the method list of a preflight response.
	AllowMethods = "POST, OPTIONS"
	// AllowHeaders is the request header list of a preflight response.
	AllowHeaders = "Content-Type"
	// AllowMaxAge is the number of seconds a browser may reuse a preflight
	// answer. The default of five seconds means a form a visitor submits once
	// pays an extra round trip, and the function invocation behind it, every
	// time.
	AllowMaxAge = "600"
)

var (
	// ErrNoOrigins reports an empty origin list.
	ErrNoOrigins = errors.New("no origin is listed")
	// ErrWildcardOrigin reports a list that holds the wildcard origin.
	ErrWildcardOrigin = errors.New("the wildcard origin is not allowed")
	// ErrInvalidOrigin reports an entry that is not a scheme and a host. A
	// browser serializes an origin as one, so any other entry would match no
	// request and refuse every one of them.
	ErrInvalidOrigin = errors.New("the origin is not a scheme and a host")
)

// wildcardOrigin is the origin value the allowlist refuses.
const wildcardOrigin = "*"

// OriginList is the allowlist of origins the API answers cross-origin requests
// for. One list backs both the preflight response and the header of an actual
// response, so the two cannot disagree.
type OriginList struct {
	allowed map[string]struct{}
}

// NewOriginList parses a comma separated origin list. Entries are trimmed,
// lower cased and deduplicated, and an empty entry is skipped.
//
// An entry must be a scheme and a host and nothing else, because that is what a
// browser serializes as an origin. A trailing slash, a missing scheme, or a path
// would otherwise deploy healthy and then refuse every request the real site
// makes, so each of them fails here instead. For that reason a list with no
// entry returns ErrNoOrigins, a list holding the wildcard returns
// ErrWildcardOrigin, and a malformed entry returns ErrInvalidOrigin.
func NewOriginList(list string) (OriginList, error) {
	origins := OriginList{allowed: map[string]struct{}{}}

	for _, entry := range strings.Split(list, ",") {
		origin := canonicalOrigin(entry)
		if origin == "" {
			continue
		}

		if origin == wildcardOrigin {
			return OriginList{}, fmt.Errorf("httpapi.NewOriginList: %w", ErrWildcardOrigin)
		}

		if !isOrigin(origin) {
			return OriginList{}, fmt.Errorf("httpapi.NewOriginList: %w: %s", ErrInvalidOrigin, origin)
		}

		origins.allowed[origin] = struct{}{}
	}

	if len(origins.allowed) == 0 {
		return OriginList{}, fmt.Errorf("httpapi.NewOriginList: %w", ErrNoOrigins)
	}

	return origins, nil
}

// canonicalOrigin trims surrounding whitespace and lower cases an origin. A
// browser serializes the scheme and the host of an origin lower case and
// without a trailing slash, so the list and the request are compared in that
// form.
func canonicalOrigin(origin string) string {
	return strings.ToLower(strings.TrimSpace(origin))
}

// isOrigin reports whether origin holds a scheme and a host and none of the
// parts an origin never carries.
func isOrigin(origin string) bool {
	parsed, err := url.Parse(origin)
	if err != nil {
		return false
	}

	return parsed.Scheme != "" &&
		parsed.Host != "" &&
		parsed.User == nil &&
		parsed.Path == "" &&
		parsed.RawQuery == "" &&
		parsed.Fragment == ""
}

// Allows reports whether origin is on the list. The comparison is exact apart
// from the whitespace and the case an origin is compared without.
func (l OriginList) Allows(origin string) bool {
	_, ok := l.allowed[canonicalOrigin(origin)]

	return ok
}

// WriteHeaders writes the CORS response headers for origin, and reports whether
// the origin is on the list. An origin that is not on the list gets no CORS
// header, so a browser withholds the response from the page.
//
// The echoed value is the listed entry, never the request header as it arrived,
// so a response cannot carry a value the request supplied.
//
// Vary: Origin is written on every response, so a shared cache keys the
// response on the origin it was asked for.
func (l OriginList) WriteHeaders(w http.ResponseWriter, origin string) bool {
	w.Header().Add(HeaderVary, "Origin")

	if !l.Allows(origin) {
		return false
	}

	w.Header().Set(HeaderAllowOrigin, canonicalOrigin(origin))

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
	w.Header().Set(HeaderAllowMaxAge, AllowMaxAge)

	return true
}
