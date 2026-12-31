// Command contactsubmit runs the contact submission Lambda function. It serves
// POST /contact/submit.
package main

import (
	"context"
	"fmt"
	"net/http"
	"os"

	"github.com/aws/aws-lambda-go/lambda"
	"go.uber.org/zap"

	"github.com/ggarcia209/portfolio-v2/backend/internal/contact"
	"github.com/ggarcia209/portfolio-v2/backend/pkg/httpapi"
	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail"
)

// buildHandler wires the configuration, the sender, and the contact handler.
func buildHandler(getenv func(string) string, sender sesmail.Sender, logger *zap.SugaredLogger) (http.Handler, error) {
	cfg, err := contact.LoadConfig(getenv)
	if err != nil {
		// contact.LoadConfig names itself in the error it returns.
		return nil, err
	}

	origins, err := httpapi.NewOriginList(cfg.AllowedOrigins)
	if err != nil {
		return nil, err
	}

	return contact.NewHandler(contact.NewService(sender, cfg), logger, origins), nil
}

// main starts the Lambda handler.
func main() {
	logger, err := zap.NewProduction()
	if err != nil {
		fmt.Println("contact submit function did not start: zap.NewProduction:", err)
		os.Exit(1)
	}

	sugar := logger.Sugar()

	client, err := sesmail.New(context.Background())
	if err != nil {
		sugar.Errorw("contact submit function did not start", zap.String("cause", err.Error()))
		os.Exit(1)
	}

	handler, err := buildHandler(os.Getenv, client, sugar)
	if err != nil {
		sugar.Errorw("contact submit function did not start", zap.String("cause", err.Error()))
		os.Exit(1)
	}

	lambda.Start(httpapi.LambdaHandler(handler))
}
