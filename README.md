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
