package httpapi_test

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/ggarcia209/portfolio-v2/backend/pkg/httpapi"
)

func TestNewOriginList(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		list      string
		expect    []string
		expectErr error
	}{
		{
			name:   "one origin",
			list:   "https://gcodes.io",
			expect: []string{"https://gcodes.io"},
		},
		{
			name:   "two origins with surrounding spaces",
			list:   " https://gcodes.io , https://www.gcodes.io ",
			expect: []string{"https://gcodes.io", "https://www.gcodes.io"},
		},
		{
			name:   "a duplicate origin is kept once",
			list:   "https://gcodes.io,https://gcodes.io",
			expect: []string{"https://gcodes.io"},
		},
		{
			name:   "empty entries are skipped",
			list:   "https://gcodes.io,,",
			expect: []string{"https://gcodes.io"},
		},
		{
			name:   "a mixed case origin is stored lower case",
			list:   "https://GCodes.io",
			expect: []string{"https://gcodes.io"},
		},
		{
			name:   "a port is kept",
			list:   "http://localhost:4321",
			expect: []string{"http://localhost:4321"},
		},
		{
			name:      "an empty list",
			list:      "",
			expectErr: httpapi.ErrNoOrigins,
		},
		{
			name:      "a list of empty entries",
			list:      " , , ",
			expectErr: httpapi.ErrNoOrigins,
		},
		{
			name:      "the wildcard origin",
			list:      "*",
			expectErr: httpapi.ErrWildcardOrigin,
		},
		{
			name:      "the wildcard beside a listed origin",
			list:      "https://gcodes.io,*",
			expectErr: httpapi.ErrWildcardOrigin,
		},
		{
			name:      "an origin with a trailing slash",
			list:      "https://gcodes.io/",
			expectErr: httpapi.ErrInvalidOrigin,
		},
		{
			name:      "an origin without a scheme",
			list:      "gcodes.io",
			expectErr: httpapi.ErrInvalidOrigin,
		},
		{
			name:      "an origin without a host",
			list:      "https://",
			expectErr: httpapi.ErrInvalidOrigin,
		},
		{
			name:      "an origin with a path",
			list:      "https://gcodes.io/contact",
			expectErr: httpapi.ErrInvalidOrigin,
		},
		{
			name:      "an origin with a query",
			list:      "https://gcodes.io?from=portfolio",
			expectErr: httpapi.ErrInvalidOrigin,
		},
		{
			name:      "an origin with a fragment",
			list:      "https://gcodes.io#contact",
			expectErr: httpapi.ErrInvalidOrigin,
		},
		{
			name:      "an origin that carries credentials",
			list:      "https://gcodes.io@evil.example.com",
			expectErr: httpapi.ErrInvalidOrigin,
		},
		{
			name:      "a malformed origin beside a listed one",
			list:      "https://gcodes.io,https://www.gcodes.io/",
			expectErr: httpapi.ErrInvalidOrigin,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			origins, err := httpapi.NewOriginList(tt.list)

			if tt.expectErr != nil {
				assert.ErrorIs(t, err, tt.expectErr)
				assert.Contains(t, err.Error(), "httpapi.NewOriginList")

				return
			}

			require.NoError(t, err)

			for _, origin := range tt.expect {
				assert.True(t, origins.Allows(origin), "origin %q is allowed", origin)
			}

			assert.False(t, origins.Allows("https://evil.example.com"))
			assert.False(t, origins.Allows(""))
		})
	}
}

func TestOriginListAllows(t *testing.T) {
	t.Parallel()

	origins, err := httpapi.NewOriginList("https://gcodes.io,https://www.gcodes.io")
	require.NoError(t, err)

	tests := []struct {
		name   string
		origin string
		expect bool
	}{
		{name: "listed apex", origin: "https://gcodes.io", expect: true},
		{name: "listed www", origin: "https://www.gcodes.io", expect: true},
		{name: "listed origin with surrounding spaces", origin: " https://gcodes.io ", expect: true},
		{name: "listed origin in mixed case", origin: "https://GCodes.io", expect: true},
		{name: "unlisted origin", origin: "https://evil.example.com", expect: false},
		{name: "listed origin over http", origin: "http://gcodes.io", expect: false},
		{name: "listed origin with a path", origin: "https://gcodes.io/contact", expect: false},
		{name: "no origin", origin: "", expect: false},
		{name: "wildcard origin", origin: "*", expect: false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.expect, origins.Allows(tt.origin))
		})
	}
}

func TestOriginListWriteHeaders(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name         string
		origin       string
		expectAllow  string
		expectListed bool
	}{
		{name: "listed origin", origin: "https://gcodes.io", expectAllow: "https://gcodes.io", expectListed: true},
		{
			name:         "listed origin in mixed case is echoed lower case",
			origin:       "https://GCodes.io",
			expectAllow:  "https://gcodes.io",
			expectListed: true,
		},
		{name: "listed origin with surrounding spaces", origin: " https://gcodes.io ", expectAllow: "https://gcodes.io", expectListed: true},
		{name: "unlisted origin", origin: "https://evil.example.com", expectAllow: "", expectListed: false},
		{name: "no origin", origin: "", expectAllow: "", expectListed: false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			origins, err := httpapi.NewOriginList("https://gcodes.io,https://www.gcodes.io")
			require.NoError(t, err)

			recorder := httptest.NewRecorder()
			listed := origins.WriteHeaders(recorder, tt.origin)

			assert.Equal(t, tt.expectListed, listed)
			assert.Equal(t, tt.expectAllow, recorder.Header().Get(httpapi.HeaderAllowOrigin))
			assert.Contains(t, recorder.Header().Values(httpapi.HeaderVary), "Origin")
			assert.Empty(t, recorder.Header().Get("Access-Control-Allow-Credentials"))
		})
	}
}

func TestOriginListWritePreflightHeaders(t *testing.T) {
	t.Parallel()

	origins, err := httpapi.NewOriginList("https://gcodes.io,https://www.gcodes.io")
	require.NoError(t, err)

	tests := []struct {
		name         string
		origin       string
		expectListed bool
	}{
		{name: "listed origin", origin: "https://www.gcodes.io", expectListed: true},
		{name: "unlisted origin", origin: "https://evil.example.com", expectListed: false},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			recorder := httptest.NewRecorder()
			listed := origins.WritePreflightHeaders(recorder, tt.origin)

			assert.Equal(t, tt.expectListed, listed)

			if !tt.expectListed {
				assert.Empty(t, recorder.Header().Get(httpapi.HeaderAllowOrigin))
				assert.Empty(t, recorder.Header().Get(httpapi.HeaderAllowMethods))
				assert.Empty(t, recorder.Header().Get(httpapi.HeaderAllowHeaders))
				assert.Empty(t, recorder.Header().Get(httpapi.HeaderAllowMaxAge))

				return
			}

			assert.Equal(t, tt.origin, recorder.Header().Get(httpapi.HeaderAllowOrigin))
			assert.Equal(t, "POST, OPTIONS", recorder.Header().Get(httpapi.HeaderAllowMethods))
			assert.Equal(t, "Content-Type", recorder.Header().Get(httpapi.HeaderAllowHeaders))
			assert.Equal(t, "600", recorder.Header().Get(httpapi.HeaderAllowMaxAge))
			assert.Empty(t, recorder.Header().Get("Access-Control-Allow-Credentials"))
		})
	}
}

func TestOriginListNeverAllowsCredentials(t *testing.T) {
	t.Parallel()

	origins, err := httpapi.NewOriginList("https://gcodes.io")
	require.NoError(t, err)

	recorder := httptest.NewRecorder()
	origins.WritePreflightHeaders(recorder, "https://gcodes.io")

	assert.Empty(t, recorder.Header().Get("Access-Control-Allow-Credentials"))
	assert.Equal(t, http.StatusOK, recorder.Code, "writing headers does not commit a status")
}
