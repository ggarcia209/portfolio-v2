# Developer commands for portfolio-v2. GC-44 and GC-45 wire these targets into CI.
PNPM ?= pnpm
PYTHON ?= python3
GO ?= go
GOLANGCI_LINT ?= golangci-lint
BACKEND_DIR := backend

# The linter version to install, read from the file the lint job reads too.
GOLANGCI_LINT_VERSION := $(shell cat .golangci-lint-version)

# The race detector flags the test job and the cache warming step share, so a
# change to them keeps the Go build cache warm.
GO_TEST_RACE := -race

.DEFAULT_GOAL := help

.PHONY: help install dev build format format-check lint typecheck test coverage design-check \
	go-build go-fmt go-test go-test-race go-test-compile go-vet go-lint go-install-lint \
	package-ssr package-contact ci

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

ci: format-check lint typecheck test build pages-check design-check ## Run the full project gate

pages-check: build ## Verify the built content pages against their acceptance criteria
	node scripts/check-pages.mjs

go-build: ## Build the Go backend module
	cd $(BACKEND_DIR) && $(GO) build ./...

go-fmt: ## Format the Go backend module with go fmt
	cd $(BACKEND_DIR) && $(GO) fmt ./...

go-test: ## Run the Go unit tests
	cd $(BACKEND_DIR) && $(GO) test ./...

go-test-race: ## Run the Go unit tests with the race detector and a coverage profile
	cd $(BACKEND_DIR) && $(GO) test $(GO_TEST_RACE) -covermode=atomic -coverprofile=coverage.out ./...

# Compiles the race instrumented test binaries and runs no test, so the caches
# a later `make go-test-race` reads hold the packages this one built.
go-test-compile: ## Compile the race instrumented Go test binaries without running them
	cd $(BACKEND_DIR) && $(GO) test $(GO_TEST_RACE) -run='^$$' ./...

go-vet: ## Vet the Go backend module
	cd $(BACKEND_DIR) && $(GO) vet ./...

go-lint: ## Lint the Go backend module with golangci-lint
	cd $(BACKEND_DIR) && $(GOLANGCI_LINT) run --config=../.golangci.yml ./...

# The released golangci-lint binaries are built with go 1.26 and cannot type
# check a module that pins go 1.27.5, so the linter is built with the toolchain
# backend/go.mod pins. GC-67 drops this target once a release ships a Go 1.27
# build.
go-install-lint: ## Install the pinned golangci-lint with the Go toolchain of the module
	$(GO) install "github.com/golangci/golangci-lint/v2/cmd/golangci-lint@$(GOLANGCI_LINT_VERSION)"

package-ssr: build ## Package the Astro server build into build/ssr/ssr.zip
	node scripts/package-ssr.mjs

package-contact: ## Package the Go contact function into build/contact/contact.zip
	node scripts/package-contact.mjs
