# Dictionary development

Read README.md and CHANGELOG.md. Use the pinned components tools, v1 specification,
Apple route table, schemas, SDK and shared workflow. Keep workflow references aligned.
Use the Dictionary Services adapter only for single, explicit lookups on the selected
target. Preserve caller, Area, device and installation checks. Exercise unavailable
and denied paths in a disposable host. Do not retry on another device or service.

Keep system definitions out of datasets, automatic reads, script inputs, fixtures,
model prompts and card payloads. Never copy or enumerate dictionaries. Use invented
test data. Keep AI explanations clearly labeled and require the user to choose the
text, destination and model. Card preview and writes belong to the host and a
separately bound Flashcards target.

Use presentation 4, complete English source labels, Simplified Chinese and per-key
fallback. Exercise the normal, empty, denied and error states in isolated native
previews. Run the README checks after editing. Document scope changes and rollback,
verify the archive, and check data retention after removal. Never publish during a test.
