package sesmail

import (
	"context"
	"fmt"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/sesv2"
	"github.com/aws/aws-sdk-go-v2/service/sesv2/types"
)

// charset is the character set SES reports for every content part.
const charset = "UTF-8"

//go:generate mockgen -package=mocks -destination=mocks/sesmail.go github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail Sender,API

// API is the SES v2 send operation the client needs.
type API interface {
	SendEmail(ctx context.Context, params *sesv2.SendEmailInput, optFns ...func(*sesv2.Options)) (*sesv2.SendEmailOutput, error)
}

// Client sends email through SES v2.
type Client struct {
	api API
}

// NewClient returns a Client that sends through api.
func NewClient(api API) *Client {
	return &Client{api: api}
}

// New returns a Client on the default AWS configuration, which reads the region
// from the environment.
func New(ctx context.Context) (*Client, error) {
	cfg, err := config.LoadDefaultConfig(ctx)
	if err != nil {
		return nil, fmt.Errorf("sesmail.New: load aws config: %w", err)
	}

	return NewClient(sesv2.NewFromConfig(cfg)), nil
}

// Send sends msg through SES. A failed call returns a *SendError that carries
// the SES error code.
func (c *Client) Send(ctx context.Context, msg Message) error {
	if err := msg.Validate(); err != nil {
		return fmt.Errorf("sesmail.Client.Send: %w", err)
	}

	if _, err := c.api.SendEmail(ctx, sendInput(msg)); err != nil {
		return newSendError(err)
	}

	return nil
}

// sendInput maps a Message onto the SES v2 request.
func sendInput(msg Message) *sesv2.SendEmailInput {
	body := &types.Body{}
	if msg.TextBody != "" {
		body.Text = content(msg.TextBody)
	}

	if msg.HTMLBody != "" {
		body.Html = content(msg.HTMLBody)
	}

	return &sesv2.SendEmailInput{
		FromEmailAddress: aws.String(msg.From),
		Destination:      &types.Destination{ToAddresses: msg.To},
		ReplyToAddresses: msg.ReplyTo,
		Content: &types.EmailContent{
			Simple: &types.Message{
				Subject: content(msg.Subject),
				Body:    body,
			},
		},
	}
}

// content returns an SES content part in UTF-8.
func content(data string) *types.Content {
	return &types.Content{
		Charset: aws.String(charset),
		Data:    aws.String(data),
	}
}
