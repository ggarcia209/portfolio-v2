package httpapi

import (
	"encoding/json"
	"fmt"
	"net/http"
)

// WriteJSON writes body as a JSON response with statusCode. When body does not
// marshal, nothing is written and the error is returned.
func WriteJSON(w http.ResponseWriter, statusCode int, body any) error {
	payload, err := json.Marshal(body)
	if err != nil {
		return fmt.Errorf("httpapi.WriteJSON: marshal body: %w", err)
	}

	w.Header().Set("Content-Type", MediaTypeJSON)
	w.WriteHeader(statusCode)

	if _, err := w.Write(payload); err != nil {
		return fmt.Errorf("httpapi.WriteJSON: write body: %w", err)
	}

	return nil
}
