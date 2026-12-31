# Developer commands for portfolio-v2. GC-44 and GC-45 wire these targets into CI.
PNPM ?= pnpm
PYTHON ?= python3
GO ?= go
GOLANGCI_LINT ?= golangci-lint
BACKEND_DIR := backend

# The Go Lambda functions run on provided.al2023, which is Linux, on the arm64
# architecture that deployment.yaml records for the SSR function (GC-34).
LAMBDA_GOOS ?= linux
LAMBDA_GOARCH ?= arm64
LAMBDA_DIR := build/lambda
LAMBDA_FUNCTIONS := contactsubmit

.DEFAULT_GOAL := help

.PHONY: help install dev build format format-check lint typecheck test coverage design-check \
	go-build go-fmt go-test go-vet go-lint package-ssr package-lambda ci

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-14s %s\n", $$1, $$2}'

install: ## Install dependencies
	$(PNPM) install

dev: ## Serve the site at http://localhost:4321
	$(PNPM) dev

build: ## Build the site into dist/
	$(PNPM) build

format: ## Format sources with Prettier
	$(PNPM) format

format-check: ## Check formatting without writing files
	$(PNPM) format:check

lint: ## Lint .astro, .ts and .tsx sources
	$(PNPM) lint

typecheck: ## Type check the project with tsc --noEmit
	$(PNPM) typecheck

test: ## Run the unit test suite
	$(PNPM) test

coverage: ## Run the unit test suite and report coverage
	$(PNPM) test:coverage

design-check: ## Verify the design tokens, contrast, token usage and hero image
	node docs/design/scripts/generate-tokens.mjs --check
	node docs/design/scripts/generate-tokens.mjs --check \
		--output src/styles/tokens.css \
		--theme src/styles/tailwind-theme.css \
		--swatches docs/design/mockups/swatch-utilities.css
	node docs/design/scripts/check-contrast.mjs
	node docs/design/scripts/check-token-usage.mjs
	$(PYTHON) docs/design/scripts/check-hero-image.py

ci: format-check lint typecheck test build design-check ## Run the full project gate

go-build: ## Build the Go backend module
	cd $(BACKEND_DIR) && $(GO) build ./...

go-fmt: ## Format the Go backend module with go fmt
	cd $(BACKEND_DIR) && $(GO) fmt ./...

go-test: ## Run the Go unit tests
	cd $(BACKEND_DIR) && $(GO) test ./...

go-vet: ## Vet the Go backend module
	cd $(BACKEND_DIR) && $(GO) vet ./...

go-lint: ## Lint the Go backend module with golangci-lint
	cd $(BACKEND_DIR) && $(GOLANGCI_LINT) run ./...

package-ssr: build ## Package the Astro server build into build/ssr/ssr.zip
	node scripts/package-ssr.mjs

package-lambda: ## Build and package each Go Lambda function into build/lambda/<name>.zip
	@set -e; for name in $(LAMBDA_FUNCTIONS); do \
		mkdir -p $(LAMBDA_DIR)/$$name; \
		( cd $(BACKEND_DIR) && GOOS=$(LAMBDA_GOOS) GOARCH=$(LAMBDA_GOARCH) CGO_ENABLED=0 \
			$(GO) build -trimpath -tags lambda.norpc -ldflags '-s -w' \
			-o ../$(LAMBDA_DIR)/$$name/bootstrap ./cmd/$$name ); \
		( cd $(LAMBDA_DIR)/$$name && zip -X -q -FS ../$$name.zip bootstrap ); \
		echo "$(LAMBDA_DIR)/$$name.zip"; \
	done
