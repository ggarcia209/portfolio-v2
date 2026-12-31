package contact

import (
	"errors"
	"fmt"
	"strings"
)

// Environment variables of the contactSubmit function. They match the
// environment of the function in deployment.yaml.
const (
	EnvarServiceEmailAddress = "SES_SERVICE_EMAIL_ADDRESS"
	EnvarAdminEmailAddress   = "SES_ADMIN_EMAIL_ADDRESS"
	// EnvarAllowedOrigins carries the comma separated origins the form may call
	// from. The AllowedOrigins parameter of the stack is its single source.
	EnvarAllowedOrigins = "ALLOWED_ORIGINS"
)

var (
	// ErrMissingFromAddress reports an empty sender address.
	ErrMissingFromAddress = errors.New("service email address is empty")
	// ErrMissingToAddress reports an empty admin address.
	ErrMissingToAddress = errors.New("admin email address is empty")
	// ErrMissingAllowedOrigins reports an empty origin list.
	ErrMissingAllowedOrigins = errors.New("allowed origins list is empty")
)

// Config holds the addresses the service sends from and to, and the origins the
// contact form may call from.
type Config struct {
	FromAddress    string
	ToAddress      string
	AllowedOrigins string
}

// LoadConfig reads the addresses through getenv.
func LoadConfig(getenv func(string) string) (Config, error) {
	fromAddress := strings.TrimSpace(getenv(EnvarServiceEmailAddress))
	if fromAddress == "" {
		return Config{}, fmt.Errorf("contact.LoadConfig: %w", ErrMissingFromAddress)
	}

	toAddress := strings.TrimSpace(getenv(EnvarAdminEmailAddress))
	if toAddress == "" {
		return Config{}, fmt.Errorf("contact.LoadConfig: %w", ErrMissingToAddress)
	}

	allowedOrigins := strings.TrimSpace(getenv(EnvarAllowedOrigins))
	if allowedOrigins == "" {
		return Config{}, fmt.Errorf("contact.LoadConfig: %w", ErrMissingAllowedOrigins)
	}

	return Config{
		FromAddress:    fromAddress,
		ToAddress:      toAddress,
		AllowedOrigins: allowedOrigins,
	}, nil
}
