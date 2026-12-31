package contact

import (
	"encoding/json"
	"errors"
	"net/http"

	"go.uber.org/zap"

	"github.com/ggarcia209/portfolio-v2/backend/pkg/httpapi"
)

// Messages the response body carries. They match docs/api/contact-submit.md.
// A success message states the outcome; a failure message names the class of
// error the status code reports. Visitor-facing copy belongs to the form
// (GC-33), not to this API.
const (
	// MessageSuccess is the body message of a 200 response.
	MessageSuccess = "request succeeded"
	// MessageInvalidRequest is the body message of a 400 response.
	MessageInvalidRequest = "invalid request"
	// MessageUnsupportedMediaType is the body message of a 415 response.
	MessageUnsupportedMediaType = "unsupported media type"
	// MessageBodyTooLarge is the body message of a 413 response.
	MessageBodyTooLarge = "request body is too large"
	// MessageTooManyRequests is the body message of a 429 response, which the
	// abuse controls (GC-29) will emit.
	MessageTooManyRequests = "too many requests"
	// MessageDeliveryFailed is the body message of a 502 response.
	MessageDeliveryFailed = "email delivery failed"
	// MessageOriginNotAllowed is the body message of a 403 response.
	MessageOriginNotAllowed = "origin not allowed"
	// MessageMethodNotAllowed is the body message of a 405 response.
	MessageMethodNotAllowed = "method not allowed"
	// MessageWrongType is the field error message of a wrongly typed field.
	MessageWrongType = "Must be a string."
)

// headerAllow names the methods the resource answers, on a 405 response.
const headerAllow = "Allow"

// messageFor returns the response message of a status code.
func messageFor(statusCode int) string {
	switch statusCode {
	case http.StatusOK:
		return MessageSuccess
	case http.StatusMethodNotAllowed:
		return MessageMethodNotAllowed
	case http.StatusRequestEntityTooLarge:
		return MessageBodyTooLarge
	case http.StatusUnsupportedMediaType:
		return MessageUnsupportedMediaType
	case http.StatusForbidden:
		return MessageOriginNotAllowed
	case http.StatusTooManyRequests:
		return MessageTooManyRequests
	case http.StatusBadGateway:
		return MessageDeliveryFailed
	default:
		return MessageInvalidRequest
	}
}

// messageBody is the JSON body of a response without field errors.
type messageBody struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
}

// fieldErrorBody is the JSON body of a response that names invalid fields.
type fieldErrorBody struct {
	Success bool         `json:"success"`
	Message string       `json:"message"`
	Errors  []FieldError `json:"errors"`
}

// Handler serves POST /contact/submit and answers the preflight request that
// precedes it. The handler owns the CORS headers: API Gateway can carry only one
// origin string and cannot reject an unlisted one.
type Handler struct {
	submitter    Submitter
	logger       *zap.SugaredLogger
	origins      httpapi.OriginList
	maxBodyBytes int64
}

// NewHandler returns a Handler that passes submissions to submitter and answers
// the preflight of a listed origin. A nil logger discards its output.
func NewHandler(submitter Submitter, logger *zap.SugaredLogger, origins httpapi.OriginList) *Handler {
	if logger == nil {
		logger = zap.NewNop().Sugar()
	}

	return &Handler{
		submitter:    submitter,
		logger:       logger,
		origins:      origins,
		maxBodyBytes: httpapi.MaxBodyBytes,
	}
}

// ServeHTTP handles POST /contact/submit and its preflight request.
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		h.writePreflight(w, r.Header.Get("Origin"))

		return
	}

	// A listed origin gets its CORS header, any other origin gets none, so a
	// browser withholds the response from the page.
	h.origins.WriteHeaders(w, r.Header.Get("Origin"))

	// The gateway routes only POST and OPTIONS here, so it refuses any other
	// method before this runs. The guard keeps the handler's own contract
	// complete, whatever route carries the request.
	if r.Method != http.MethodPost {
		h.writeMethodNotAllowed(w)

		return
	}

	if err := httpapi.RequireJSON(r); err != nil {
		h.writeFailure(w, http.StatusUnsupportedMediaType)

		return
	}

	submission, ok := h.decode(w, r)
	if !ok {
		return
	}

	if err := h.submitter.Submit(r.Context(), submission); err != nil {
		h.writeSubmitError(w, err)

		return
	}

	h.write(w, http.StatusOK, messageBody{Success: true, Message: MessageSuccess})
}

// writeMethodNotAllowed answers a request whose method the resource does not
// serve. The Allow header names the methods it does.
func (h *Handler) writeMethodNotAllowed(w http.ResponseWriter) {
	w.Header().Set(headerAllow, httpapi.AllowMethods)
	h.writeFailure(w, http.StatusMethodNotAllowed)
}

// writePreflight answers an OPTIONS request: 204 without a body for a listed
// origin, and 403 for any other origin.
func (h *Handler) writePreflight(w http.ResponseWriter, origin string) {
	if h.origins.WritePreflightHeaders(w, origin) {
		w.WriteHeader(http.StatusNoContent)

		return
	}

	h.logger.Warnw("contact preflight rejected", zap.String("reason", "origin_not_allowed"))
	h.writeFailure(w, http.StatusForbidden)
}

// decode reads the submission from the request body, and writes the failure
// response when the body is not valid.
func (h *Handler) decode(w http.ResponseWriter, r *http.Request) (Submission, bool) {
	var submission Submission

	err := httpapi.DecodeJSON(r, &submission, h.maxBodyBytes)
	if err == nil {
		return submission, true
	}

	h.writeDecodeError(w, err)

	return Submission{}, false
}

// writeDecodeError maps a body failure onto its response. The log line carries
// a reason for the failure and none of the body content.
//
// A type error names a field only when the mismatch sits under a struct field.
// A body that is a scalar or an array instead of an object leaves the field
// empty, so it is reported as a malformed body with no field error to place.
func (h *Handler) writeDecodeError(w http.ResponseWriter, err error) {
	typeErr := &json.UnmarshalTypeError{}
	isTypeErr := errors.As(err, &typeErr)

	switch {
	case errors.Is(err, httpapi.ErrBodyTooLarge):
		h.logBodyRejection("body_too_large")
		h.writeFailure(w, http.StatusRequestEntityTooLarge)
	case errors.Is(err, httpapi.ErrEmptyBody):
		h.logBodyRejection("empty_body")
		h.writeFailure(w, http.StatusBadRequest)
	case errors.Is(err, httpapi.ErrUnknownField):
		h.logBodyRejection("unknown_field")
		h.writeFailure(w, http.StatusBadRequest)
	case isTypeErr && typeErr.Field != "":
		h.logBodyRejection("wrong_type")
		h.writeFieldErrors(w, []FieldError{{Field: typeErr.Field, Message: MessageWrongType}})
	case isTypeErr:
		h.logBodyRejection("wrong_body_type")
		h.writeFailure(w, http.StatusBadRequest)
	default:
		h.logBodyRejection("invalid_json")
		h.writeFailure(w, http.StatusBadRequest)
	}
}

// writeSubmitError maps a submit failure onto its response.
func (h *Handler) writeSubmitError(w http.ResponseWriter, err error) {
	invalid := &InvalidSubmissionError{}
	if errors.As(err, &invalid) {
		h.logger.Warnw("contact submission rejected", zap.Int("invalid_fields", len(invalid.Fields)))
		h.writeFieldErrors(w, invalid.Fields)

		return
	}

	h.logger.Desugar().Error("contact submission failed", failureFields(err)...)
	h.writeFailure(w, http.StatusBadGateway)
}

// failureFields returns the log fields of a submit failure. A delivery failure
// reports the SES error code only, so submitter content stays out of the log.
func failureFields(err error) []zap.Field {
	delivery := &DeliveryError{}
	if errors.As(err, &delivery) {
		return delivery.LogFields()
	}

	return []zap.Field{zap.String("error", "unclassified submit failure")}
}

// writeFieldErrors writes a 400 body that names the invalid fields.
func (h *Handler) writeFieldErrors(w http.ResponseWriter, fieldErrors []FieldError) {
	if fieldErrors == nil {
		fieldErrors = []FieldError{}
	}

	h.write(w, http.StatusBadRequest, fieldErrorBody{
		Success: false,
		Message: MessageInvalidRequest,
		Errors:  fieldErrors,
	})
}

// writeFailure writes the failure body of a status code.
func (h *Handler) writeFailure(w http.ResponseWriter, statusCode int) {
	h.write(w, statusCode, messageBody{
		Success: false,
		Message: messageFor(statusCode),
	})
}

// write writes the body, and logs a failure to write it.
func (h *Handler) write(w http.ResponseWriter, statusCode int, body any) {
	if err := httpapi.WriteJSON(w, statusCode, body); err != nil {
		h.logger.Errorw("contact response not written", zap.Error(err))
	}
}

// logBodyRejection logs a rejected request body with its reason only.
func (h *Handler) logBodyRejection(reason string) {
	h.logger.Warnw("contact submission body rejected", zap.String("reason", reason))
}
