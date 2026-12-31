package sesmail_test

import (
	"errors"
	"testing"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/sesv2"
	"github.com/aws/aws-sdk-go-v2/service/sesv2/types"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	gomock "go.uber.org/mock/gomock"

	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail"
	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail/mocks"
)

// verifyInput asserts the SES request carries the message fields.
func verifyInput(t *testing.T, params *sesv2.SendEmailInput) {
	t.Helper()

	assert.Equal(t, "service@example.com", aws.ToString(params.FromEmailAddress))
	require.NotNil(t, params.Destination)
	assert.Equal(t, []string{"admin@example.com"}, params.Destination.ToAddresses)
	assert.Equal(t, []string{"visitor@example.com"}, params.ReplyToAddresses)
	require.NotNil(t, params.Content)
	require.NotNil(t, params.Content.Simple)
	assert.Equal(t, "gcodes.io | New Contact Request", aws.ToString(params.Content.Simple.Subject.Data))
	assert.Equal(t, "UTF-8", aws.ToString(params.Content.Simple.Subject.Charset))
	require.NotNil(t, params.Content.Simple.Body)
	assert.Equal(t, "From: visitor@example.com", aws.ToString(params.Content.Simple.Body.Text.Data))
	assert.Equal(t, "UTF-8", aws.ToString(params.Content.Simple.Body.Text.Charset))
	assert.Equal(t, "<p>From: visitor@example.com</p>", aws.ToString(params.Content.Simple.Body.Html.Data))
	assert.Equal(t, "UTF-8", aws.ToString(params.Content.Simple.Body.Html.Charset))
}

func TestClientSend(t *testing.T) {
	t.Parallel()

	sesErr := &types.BadRequestException{
		Message: aws.String("Email address is not verified: visitor@example.com"),
	}

	tests := []struct {
		name         string
		modify       func(msg *sesmail.Message)
		mockSetup    func(api *mocks.MockAPI)
		expectErr    bool
		expectCode   string
		expectNoCall bool
	}{
		{
			name:   "success",
			modify: func(_ *sesmail.Message) {},
			mockSetup: func(api *mocks.MockAPI) {
				api.EXPECT().SendEmail(gomock.Any(), gomock.Any()).
					DoAndReturn(func(_ any, params *sesv2.SendEmailInput, _ ...func(*sesv2.Options)) (*sesv2.SendEmailOutput, error) {
						verifyInput(t, params)

						return &sesv2.SendEmailOutput{MessageId: aws.String("message-id")}, nil
					})
			},
		},
		{
			name:   "ses rejection",
			modify: func(_ *sesmail.Message) {},
			mockSetup: func(api *mocks.MockAPI) {
				api.EXPECT().SendEmail(gomock.Any(), gomock.Any()).
					Return(nil, sesErr)
			},
			expectErr:  true,
			expectCode: "BadRequestException",
		},
		{
			name:   "ses error without a code",
			modify: func(_ *sesmail.Message) {},
			mockSetup: func(api *mocks.MockAPI) {
				api.EXPECT().SendEmail(gomock.Any(), gomock.Any()).
					Return(nil, errors.New("network unreachable"))
			},
			expectErr: true,
		},
		{
			name:         "message without a subject is not sent",
			modify:       func(msg *sesmail.Message) { msg.Subject = "" },
			mockSetup:    func(_ *mocks.MockAPI) {},
			expectErr:    true,
			expectNoCall: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			ctrl := gomock.NewController(t)
			defer ctrl.Finish()

			mockAPI := mocks.NewMockAPI(ctrl)
			tt.mockSetup(mockAPI)

			msg := validMessage()
			tt.modify(&msg)

			client := sesmail.NewClient(mockAPI)
			err := client.Send(t.Context(), msg)

			if !tt.expectErr {
				assert.NoError(t, err)

				return
			}

			require.Error(t, err)
			assert.Equal(t, tt.expectCode, sesmail.CodeOf(err))

			if tt.expectNoCall {
				assert.ErrorIs(t, err, sesmail.ErrInvalidMessage)
			}
		})
	}
}

func TestClientImplementsSender(t *testing.T) {
	assert.Implements(t, (*sesmail.Sender)(nil), sesmail.NewClient(nil))
}

// TestSendErrorCarriesCodeForLogging pins the property a caller relies on to
// log a failed send without the message that carries submitter content.
func TestSendErrorCarriesCodeForLogging(t *testing.T) {
	sesErr := &types.BadRequestException{
		Message: aws.String("Email address is not verified: visitor@example.com"),
	}

	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	mockAPI := mocks.NewMockAPI(ctrl)
	mockAPI.EXPECT().SendEmail(gomock.Any(), gomock.Any()).Return(nil, sesErr)

	err := sesmail.NewClient(mockAPI).Send(t.Context(), validMessage())
	require.Error(t, err)

	sendErr := &sesmail.SendError{}
	require.ErrorAs(t, err, &sendErr)

	assert.Equal(t, "BadRequestException", sendErr.Code)
	assert.NotContains(t, sendErr.Code, "visitor@example.com")
	assert.Contains(t, sendErr.Error(), "not verified")
}

func TestSendErrorWrapsCause(t *testing.T) {
	cause := errors.New("network unreachable")
	err := &sesmail.SendError{Code: "Throttling", Err: cause}

	assert.ErrorIs(t, err, cause)
	assert.Contains(t, err.Error(), "Throttling")
	assert.Contains(t, err.Error(), "network unreachable")
	assert.Equal(t, "Throttling", sesmail.CodeOf(err))
}

func TestCodeOfPlainError(t *testing.T) {
	assert.Empty(t, sesmail.CodeOf(errors.New("network unreachable")))
}
