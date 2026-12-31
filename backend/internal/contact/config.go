package contact

import (
	"errors"
	"fmt"
	"strings"
)

// Environment variables that carry the email addresses. They match the
// environment of the contactSubmit function in deployment.yaml.
const (
	EnvarServiceEmailAddress = "SES_SERVICE_EMAIL_ADDRESS"
	EnvarAdminEmailAddress   = "SES_ADMIN_EMAIL_ADDRESS"
)

var (
	// ErrMissingFromAddress reports an empty sender address.
	ErrMissingFromAddress = errors.New("service email address is empty")
	// ErrMissingToAddress reports an empty admin address.
	ErrMissingToAddress = errors.New("admin email address is empty")
)

// Config holds the addresses the service sends from and to.
type Config struct {
	FromAddress string
	ToAddress   string
}

// LoadConfig reads the addresses through getenv.
func LoadConfig(getenv func(string) string) (Config, error) {
	fromAddress := strings.TrimSpace(getenv(EnvarServiceEmailAddress))
	if fromAddress == "" {
		return Config{}, fmt.Errorf("contact.LoadConfig: %s: %w", EnvarServiceEmailAddress, ErrMissingFromAddress)
	}

	toAddress := strings.TrimSpace(getenv(EnvarAdminEmailAddress))
	if toAddress == "" {
		return Config{}, fmt.Errorf("contact.LoadConfig: %s: %w", EnvarAdminEmailAddress, ErrMissingToAddress)
	}

	return Config{FromAddress: fromAddress, ToAddress: toAddress}, nil
}
