# Dictionary

Use **Look Up** for one word or phrase in the dictionaries enabled on the Mac
you choose. The result is the first system match in plain text. A missing
definition can also mean the relevant dictionary is disabled. Check Dictionary
on that Mac. Offline lookup still needs a reachable, unlocked target and a
connection to your workspace host. A failed lookup never tries another Mac or
sends the word to an AI service.

Install through the signed Aides catalog on Aides 0.8.1 or later. Both client and
server need Apple v1. In an Area, bind Dictionary, allow lookup and select the
Mac before enabling Look Up. Agent requests need their own applicable grants.
The optional zero-based UTF-16 offset selects one word in a short selection.
Omit the offset for a complete phrase. Limit input to 256 UTF-16 units and one
line. The host limits the result to 8,192 units and reports truncation.

For an independent AI explanation choose **Explain a word** in Chat. From a
supported selection use **Ask Aides**, check the term, select the skill and model,
then send when ready. For study, select the word and choose **Add to Flashcards**.
Connect Flashcards in the same Area and review the question, your answer and the
target before saving. Never use a system definition as the answer.

## My Dictionary

Create or select one personal dictionary dataset for this Area. Allow the
personal entry read and search operations together. Enable add, edit, delete
and history operations separately as needed. Bind My Dictionary and Look Up
to the same connector for navigation. Personal entries work without a model,
internet or an Apple source while your workspace host is available.

- Use **New entry** for your definition, example sentence and notes. A term
  must be unique. If a term exists, expand the entry and edit it. Change
  **Favorite** there to keep or remove the bookmark without deleting the entry.
- Search by term or show favorites only. Filtering happens before pagination.
  Choose page 1 for a new search. With a blank search, reload the page to apply
  the page number and favorites filter. Each page holds up to 25 entries.
- **Save word as a new favorite** on Look Up uses the term and the dataset
  revision returned by the history read. With history access disabled, create
  favorites in My Dictionary. No system definition is included.
- History is opt-in per lookup. Choose **Preview updated history**, review the
  last 20 distinct terms, then save. Expand the saved terms and choose
  **Clear all history** to delete the history row. Personal entries and other
  records such as chats are independent.

All writes need host approval. A changed revision or record version stops the
write. Reload the entry, inspect the newest version and decide whether to
edit again. Check any pending receipt before retrying. Removing the component
leaves the dataset in the workspace. The first storage format is version 1.
Keep the original dataset intact for any future copy migration or rollback.

## Local checks

Use Node.js 24.12+ and check out the tools revision from the workflow.

~~~sh
git clone https://github.com/Aides-Project/components.git .aides-tools
git -C .aides-tools checkout --detach "$(awk -F@ '/uses: Aides-Project/{print $2}' .github/workflows/check.yml)"
export AIDES_COMPONENT_CLI="$PWD/.aides-tools/cli/index.mts"
for command in inspect validate locales test package; do node "$AIDES_COMPONENT_CLI" "$command"; done
for fixture in test/fixtures/contracts*.json; do node "$AIDES_COMPONENT_CLI" test component "$fixture"; done
node --test 'test/**/*.test.mjs'
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Use a disposable debug server and synthetic fixtures for integration tests.
Do not use personal records. Test denial, revocation, an offline target and a
missing dictionary before accepting a build. Publishing needs separate approval.

### Isolated integration

Set AIDES_DEBUG_SERVER to a compatible absolute debug AidesServer path with
a matching AidesComponentRunner. Run the following from the repository root.

~~~sh
zip=dist/dictionary-1.0.0.zip
node .aides-tools/cli/isolated.mts "$zip" test/fixtures/local.json
node .aides-tools/cli/isolated.mts "$zip" test/fixtures/panel.json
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
