// Package httpapi holds the HTTP decoding, response, and Lambda adapters shared
// by the backend services.
package httpapi

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"strings"
)

const (
	// MediaTypeJSON is the media type the JSON helpers accept and write.
	MediaTypeJSON = "application/json"
	// MaxBodyBytes caps the request body read by DecodeJSON.
	MaxBodyBytes int64 = 32 << 10
)

var (
	// ErrUnsupportedMediaType reports a request that does not declare JSON.
	ErrUnsupportedMediaType = errors.New("content type is not application/json")
	// ErrBodyTooLarge reports a request body above the size limit.
	ErrBodyTooLarge = errors.New("request body exceeds the size limit")
	// ErrEmptyBody reports a request body with no content.
	ErrEmptyBody = errors.New("request body is empty")
	// ErrUnknownField reports a field the target struct does not declare.
	ErrUnknownField = errors.New("request body contains an unknown field")
	// ErrInvalidJSON reports a body that does not decode into the target struct.
	ErrInvalidJSON = errors.New("request body is not valid json")
)

// RequireJSON returns ErrUnsupportedMediaType unless the request declares the
// JSON media type. Header parameters, such as a charset, are accepted.
func RequireJSON(r *http.Request) error {
	mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || mediaType != MediaTypeJSON {
		return ErrUnsupportedMediaType
	}

	return nil
}

// DecodeJSON reads the request body into dst. It rejects unknown fields, an
// empty body, and a body longer than maxBytes.
func DecodeJSON(r *http.Request, dst any, maxBytes int64) error {
	if r.Body == nil {
		return ErrEmptyBody
	}

	body, err := io.ReadAll(io.LimitReader(r.Body, maxBytes+1))
	if err != nil {
		return fmt.Errorf("io.ReadAll: %w", err)
	}

	if int64(len(body)) > maxBytes {
		return ErrBodyTooLarge
	}

	if len(bytes.TrimSpace(body)) == 0 {
		return ErrEmptyBody
	}

	decoder := json.NewDecoder(bytes.NewReader(body))
	decoder.DisallowUnknownFields()

	if err := decoder.Decode(dst); err != nil {
		return decodeError(err)
	}

	// A second value in the same body is a malformed request.
	if err := decoder.Decode(new(json.RawMessage)); !errors.Is(err, io.EOF) {
		return ErrInvalidJSON
	}

	return nil
}

// decodeCaller names the call that produced a decode error.
const decodeCaller = "json.Decoder.Decode"

// decodeError classifies a failed decode so callers can map it to a status code.
// The sentinel stays in the chain, and the decoder error stays with it for the
// *json.UnmarshalTypeError field.
func decodeError(err error) error {
	typeErr := &json.UnmarshalTypeError{}
	if errors.As(err, &typeErr) {
		return fmt.Errorf("%w: "+decodeCaller+": %w", ErrInvalidJSON, err)
	}

	if strings.HasPrefix(err.Error(), "json: unknown field ") {
		return fmt.Errorf("%w: "+decodeCaller+": %w", ErrUnknownField, err)
	}

	return fmt.Errorf("%w: "+decodeCaller+": %w", ErrInvalidJSON, err)
}
