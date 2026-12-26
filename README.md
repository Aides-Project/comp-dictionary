# Dictionary

## Overview

Dictionary helps readers look up a word or phrase on a Mac they choose and
build a personal vocabulary in Aides. You can use your own vocabulary without
connecting a system dictionary or a model.

## Features

- **Look Up** shows the first match from the selected Mac’s enabled
  dictionaries as plain text. If a lookup fails, it never tries another Mac
  or sends the term to an AI service.
- **My Dictionary** stores your own definitions, example sentences, notes
  and favorites. You can also choose which terms to keep in lookup history.
- **Explain a word** is a separate Chat skill. It labels its AI explanation
  and gives an original example.

## Getting started

After installing Dictionary in your workspace, add it to an Area.

1. Bind the Dictionary connector, allow lookup and select the Mac to use.
2. Enable **Look Up**. Enter one word or phrase on a single line and choose
   **Look Up**. If there is no match, check spelling and the dictionaries
   enabled in the Dictionary app on that Mac.
3. To keep personal entries, create or select one personal dictionary dataset
   for the Area. Bind **My Dictionary** and **Look Up** to the same connector
   so you can navigate between them.

## Examples

### Look up and remember a phrase

Enter `ice cream` in **Look Up** to search for the whole phrase. To keep the
term, choose **Preview updated history**, review the last 20 distinct terms
and choose **Save history**. Each lookup is opt-in. Expand **Saved terms**
and choose **Clear all history** to remove only that history. Personal
entries, favorites and chats remain.

**Save word as a new favorite** saves the term alone. This action uses the
dataset revision from the history read. With history access disabled, create
favorites in **My Dictionary**.

### Write and find your own entry

In **My Dictionary**, choose **New entry** and enter a unique term. For
example, add `scoop` with the example “I ordered one scoop of ice cream.”
Write your own definition and notes. If the term already exists, expand it
and edit it. Change **Favorite** there to add or remove the bookmark.

Search by term or turn on **Favorites only**. Filters apply before pagination.
Start a new search on page 1. With a blank search, use **Reload** to apply
the page number and favorites filter. A page holds up to 25 entries.

### Check a system definition in Chat

On the Mac authorized for lookup, ask “Look up ‘scoop’ in the system
dictionary.” With Agent access, the host can show the word, source, match
status, plain-text definition and any truncation warning in a temporary
card on that Mac. No match? Check the spelling and enabled dictionaries.
If access ends or the card expires, make a new request to look up the word
again. Reopening the chat never repeats the lookup.

### Ask for an explanation or make a card

In Chat, choose **Explain a word** and ask “How is scoop used as a verb?”
From a supported selection, select just the word and choose **Ask Aides**.
Check the term, skill and model before sending.

For study, select just the word and choose **Add to Flashcards**. Review
the question, your own answer and the destination deck before saving.
Never copy a system definition into a flashcard.

## Requirements

- Use Aides 0.8.3 or later. Both client and server need Apple v1 and
  chat summary v1 support. The selected Mac must be reachable and unlocked. Lookup
  works offline on that Mac while the workspace host remains reachable.
- Personal entries need the workspace host. They work without an Apple
  source, internet access or a model.
- AI explanations need a configured Chat model. Saving a card requires
  Flashcards connected in the same Area.

## Permissions

- Allow the selected Mac to look up one explicit term at a time. Agent
  requests need their own applicable grants. The system definition stays
  out of personal entries, saved terms, chat history, model inputs and
  flashcards. The temporary result has no save, share or retry actions.
- Allow personal entry reads and searches together. Enable add, edit,
  delete and history operations separately as needed. All writes need host
  approval. If a dataset revision or record version changes, the write stops.
  Check any pending receipt, reload the latest entry and review it before
  deciding whether to retry.
- The selected Chat model receives the text you choose to send. Flashcards
  has its own binding and requires separate approval to save a card.

Removing Dictionary leaves its dataset in the workspace.

## Development

The lookup operation accepts a single line of up to 256 UTF-16 units.
Omit `offset` for a complete phrase or supply a zero-based UTF-16 offset
to select one word. The host limits results to 8,192 units and reports
truncation. The initial storage format is version 1. Preserve the original
dataset for future copy migration or rollback.

### Local checks

Use Node.js 24.12+ with a reviewed components checkout supporting
`chatSummary:1`. The current public workflow pin predates this feature.
For development, point AIDES_COMPONENT_CLI at the checkout's absolute
`cli/index.mts` path. Align all workflow pins with the reviewed public
revision before release.

~~~sh
for command in inspect validate locales test package; do node "$AIDES_COMPONENT_CLI" "$command"; done
for fixture in test/fixtures/contracts*.json; do node "$AIDES_COMPONENT_CLI" test component "$fixture"; done
node --test 'test/**/*.test.mjs'
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
node "$AIDES_COMPONENT_CLI" publication check --version 1.1.0
~~~

Use a disposable debug server and synthetic fixtures for integration tests.
Do not use personal records. Test denial, revocation, an offline target and a
missing dictionary before accepting a build. Publishing needs separate approval.

### Isolated integration

Set AIDES_DEBUG_SERVER to a compatible absolute debug AidesServer path with
a matching AidesComponentRunner. Run the following from the repository root.

~~~sh
zip=dist/dictionary-1.1.0.zip
node "$(dirname "$AIDES_COMPONENT_CLI")/isolated.mts" "$zip" test/fixtures/local.json
node "$(dirname "$AIDES_COMPONENT_CLI")/isolated.mts" "$zip" test/fixtures/panel.json
node integration/isolated.mjs "$zip"
~~~

The last check approves synthetic writes only in its own fresh workspace,
tests denial without Apple access and confirms that clearing history leaves
favorites intact. Use a debug desktop and the matching preview-panel.json
and preview-vocabulary.json fixtures to check both languages and empty, error
and denied states. Test the real lookup separately in a trusted test catalog.
Check a phrase, mixed scripts, a missing word, target disconnect and revocation.
Select a synthetic PDF word, preview a card with a bound target and cancel.
Repeat without Flashcards access. Verify no write occurs in either case.

Use a synthetic definition with a unique marker for chat tests. Verify it
appears only in the authorized Mac’s temporary card. Inspect local and cloud
model inputs, receipts, saved messages and a second client's view for the
marker. Check expiry, revocation, cancellation and an offline Mac. Verify
that no additional lookup runs. To roll back, use the previously signed
version with its compatible host and preserve the personal dataset.

## Contributing

Follow the [contribution guide](CONTRIBUTING.md) and [development
checklist](AGENTS.md). Include a synthetic regression case and report
permission or compatibility changes and the verified archive digest.
Keep the [changelog](CHANGELOG.md) up to date.

Official installation goes through the signed Aides catalog once listed.
GitHub Releases document changes. Source archives and test ZIPs are for
development. Independent forks manage their own releases.

## License

[MIT](LICENSE). Keep the copyright and permission notice with copies.
