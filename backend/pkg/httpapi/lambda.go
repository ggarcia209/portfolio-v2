package httpapi

import (
	"bytes"
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"github.com/aws/aws-lambda-go/events"
)

// ErrInvalidBase64Body reports a proxy event that marks its body as base64 and
// holds no valid base64.
var ErrInvalidBase64Body = errors.New("event body is not valid base64")

// LambdaHandler adapts next to an API Gateway REST proxy handler. The response
// carries single-value headers only, which is enough for JSON responses.
func LambdaHandler(next http.Handler) func(context.Context, events.APIGatewayProxyRequest) (events.APIGatewayProxyResponse, error) {
	return func(ctx context.Context, event events.APIGatewayProxyRequest) (events.APIGatewayProxyResponse, error) {
		request, err := NewRequest(ctx, event)
		if err != nil {
			return events.APIGatewayProxyResponse{}, fmt.Errorf("httpapi.LambdaHandler: build request: %w", err)
		}

		recorder := newRecorder()
		next.ServeHTTP(recorder, request)

		return recorder.proxyResponse(), nil
	}
}

// NewRequest builds the request an API Gateway REST proxy event describes.
func NewRequest(ctx context.Context, event events.APIGatewayProxyRequest) (*http.Request, error) {
	body, err := eventBody(event)
	if err != nil {
		return nil, fmt.Errorf("httpapi.NewRequest: %w", err)
	}

	target := targetURL(event)
	request, err := http.NewRequestWithContext(ctx, event.HTTPMethod, target, bytes.NewReader(body))
	if err != nil {
		return nil, fmt.Errorf("httpapi.NewRequest: %w", err)
	}

	for key, value := range event.Headers {
		request.Header.Set(key, value)
	}

	for key, values := range event.MultiValueHeaders {
		request.Header[http.CanonicalHeaderKey(key)] = append([]string(nil), values...)
	}

	return request, nil
}

// eventBody returns the decoded request body of the event.
func eventBody(event events.APIGatewayProxyRequest) ([]byte, error) {
	if !event.IsBase64Encoded {
		return []byte(event.Body), nil
	}

	body, err := base64.StdEncoding.DecodeString(event.Body)
	if err != nil {
		return nil, fmt.Errorf("%w: %w", ErrInvalidBase64Body, err)
	}

	return body, nil
}

// targetURL returns the request URL the event describes.
func targetURL(event events.APIGatewayProxyRequest) string {
	query := url.Values{}
	for key, values := range event.MultiValueQueryStringParameters {
		query[key] = append([]string(nil), values...)
	}

	for key, value := range event.QueryStringParameters {
		if _, ok := query[key]; !ok {
			query[key] = []string{value}
		}
	}

	scheme := headerValue(event.Headers, "X-Forwarded-Proto")
	if scheme == "" {
		scheme = "https"
	}

	path := event.Path
	if path == "" {
		path = "/"
	}

	target := url.URL{
		Scheme:   scheme,
		Host:     headerValue(event.Headers, "Host"),
		Path:     path,
		RawQuery: query.Encode(),
	}

	return target.String()
}

// headerValue returns the value of a header the event carries, ignoring case.
func headerValue(headers map[string]string, name string) string {
	for key, value := range headers {
		if strings.EqualFold(key, name) {
			return value
		}
	}

	return ""
}

// recorder captures a handler response so it can become a proxy response.
type recorder struct {
	header      http.Header
	body        bytes.Buffer
	statusCode  int
	wroteHeader bool
}

func newRecorder() *recorder {
	return &recorder{header: http.Header{}}
}

// Header returns the header map the handler writes to.
func (r *recorder) Header() http.Header {
	return r.header
}

// Write stores body bytes and reports 200 when the handler wrote no status.
func (r *recorder) Write(p []byte) (int, error) {
	if !r.wroteHeader {
		r.WriteHeader(http.StatusOK)
	}

	return r.body.Write(p)
}

// WriteHeader stores the first status code the handler reports.
func (r *recorder) WriteHeader(statusCode int) {
	if r.wroteHeader {
		return
	}

	r.statusCode = statusCode
	r.wroteHeader = true
}

// proxyResponse converts the captured response into an API Gateway response.
func (r *recorder) proxyResponse() events.APIGatewayProxyResponse {
	statusCode := r.statusCode
	if statusCode == 0 {
		statusCode = http.StatusOK
	}

	headers := make(map[string]string, len(r.header))
	for key := range r.header {
		headers[key] = r.header.Get(key)
	}

	return events.APIGatewayProxyResponse{
		StatusCode: statusCode,
		Headers:    headers,
		Body:       r.body.String(),
	}
}
