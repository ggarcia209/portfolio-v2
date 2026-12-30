# Developer commands for portfolio-v2. GC-44 wires these targets into CI.
PNPM ?= pnpm

.DEFAULT_GOAL := help

.PHONY: help install dev build format format-check lint typecheck test coverage ci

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

ci: format-check lint typecheck test build ## Run the full project gate
