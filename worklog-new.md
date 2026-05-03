## i18n Conversion: CategoriesView, ScannerView, TopicSearchView

### Summary
Converted all hardcoded Spanish strings in three components to use the i18n system (useLang() hook + t.xxx translation keys).

### Changes Made

#### CategoriesView (~line 1459)
- Added const { t } = useLang();
- Replaced 16 hardcoded Spanish strings with t.categoriesView.* keys
- Toast messages, form labels, placeholders, button text, dialog titles, category count labels

#### ScannerView (~line 1687)
- Added const { t } = useLang();
- Replaced 50+ hardcoded Spanish strings with t.scanner.* keys
- All UI text: page title, step descriptions, tab labels, form labels/placeholders, toast messages, loading states, review/import screens, troubleshooting tips
- Template strings with interpolation for dynamic values like file counts and book counts

#### TopicSearchView (~line 2276)
- Added const { t } = useLang();
- Replaced 15 hardcoded Spanish strings with t.topicSearch.* keys
- Removed hardcoded exampleTopics array; now uses t.topicSearch.examples from i18n
- All UI text: title, description, search input placeholder, button, info card, loading states, results count, no results message

### Verification
- bun run lint passes with no errors
- No logic or JSX structure changes were made
- All three components now fully support English/Spanish switching via the language toggle
