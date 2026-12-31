package contact_test

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/ggarcia209/portfolio-v2/backend/internal/contact"
)

func TestRenderText(t *testing.T) {
	submission := contact.Submission{
		Email:   "visitor@example.com",
		Subject: "Photography session",
		Message: "Hello,\nI would like to book a session.",
	}

	body := contact.RenderText(submission)

	assert.Equal(
		t,
		"From: visitor@example.com\nSubject: Photography session\nMessage: Hello,\nI would like to book a session.\n",
		body,
	)
}

func TestRenderTextTrimsWhitespace(t *testing.T) {
	submission := contact.Submission{
		Email:   "  visitor@example.com  ",
		Subject: " Photography session ",
		Message: "  Hello  ",
	}

	body := contact.RenderText(submission)

	assert.Equal(t, "From: visitor@example.com\nSubject: Photography session\nMessage: Hello\n", body)
}

func TestRenderHTML(t *testing.T) {
	submission := contact.Submission{
		Email:   "visitor@example.com",
		Subject: "Photography session",
		Message: "Hello, I would like to book a session.",
	}

	body, err := contact.RenderHTML(submission)

	require.NoError(t, err)
	assert.Contains(t, body, "visitor@example.com")
	assert.Contains(t, body, "Photography session")
	assert.Contains(t, body, "Hello, I would like to book a session.")
	assert.Contains(t, body, "<h1")
}

func TestRenderHTMLEscapesSubmitterMarkup(t *testing.T) {
	submission := contact.Submission{
		Email:   "visitor@example.com",
		Subject: `<script>alert("subject")</script>`,
		Message: `<img src=x onerror="alert(1)"> & <b>bold</b>`,
	}

	body, err := contact.RenderHTML(submission)

	require.NoError(t, err)
	assert.NotContains(t, body, "<script>")
	assert.NotContains(t, body, "<img")
	assert.NotContains(t, body, "<b>")
	assert.Contains(t, body, "&lt;script&gt;alert(&#34;subject&#34;)&lt;/script&gt;")
	assert.Contains(t, body, "&lt;img src=x onerror=&#34;alert(1)&#34;&gt; &amp; &lt;b&gt;bold&lt;/b&gt;")
}

func TestRenderHTMLKeepsOtherFields(t *testing.T) {
	submission := contact.Submission{
		Email:   "visitor@example.com",
		Subject: "Photography session",
		Message: "Line one\nLine two",
	}

	body, err := contact.RenderHTML(submission)

	require.NoError(t, err)
	assert.True(t, strings.Contains(body, "Line one\nLine two"), "the message keeps its line breaks")
}
