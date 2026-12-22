# Tokenization Service

Batch text tokenization API for vocabulary lookup, running on Cloudflare Workers.

## Use Case

Users read content and need to check which words are in their vocabulary book. This service:
1. Takes an array of sentences
2. Tokenizes each sentence into words
3. Returns normalized forms for dictionary lookup
4. Includes POS tags so clients can filter unwanted types (numbers, pronouns, copulas, etc.)

## API Usage

### Endpoint

```
POST /
```

### Request Format

```json
{
  "sentences": [
    "I love learning new words.",
    "This is a beautiful day!",
    "She has been studying English for 5 years."
  ]
}
```

### Response Format

```json
{
  "results": [
    [
      { "text": "I", "normal": "i", "tags": ["Pronoun", "Nominative", "Singular"] },
      { "text": "love", "normal": "love", "tags": ["Verb", "PresentTense"] },
      { "text": "learning", "normal": "learn", "tags": ["Verb", "Gerund"] },
      { "text": "new", "normal": "new", "tags": ["Adjective"] },
      { "text": "words", "normal": "word", "tags": ["Noun", "Plural"] },
      { "text": ".", "normal": ".", "tags": ["Punctuation"] }
    ],
    [
      { "text": "This", "normal": "this", "tags": ["Determiner", "Demonstrative"] },
      { "text": "is", "normal": "is", "tags": ["Copula", "PresentTense"] },
      { "text": "a", "normal": "a", "tags": ["Determiner", "Article"] },
      { "text": "beautiful", "normal": "beautiful", "tags": ["Adjective"] },
      { "text": "day", "normal": "day", "tags": ["Noun", "Singular"] },
      { "text": "!", "normal": "!", "tags": ["Punctuation"] }
    ],
    [
      { "text": "She", "normal": "she", "tags": ["Pronoun", "Feminine", "Nominative"] },
      { "text": "has", "normal": "have", "tags": ["Verb", "Auxiliary"] },
      { "text": "been", "normal": "be", "tags": ["Auxiliary", "PastTense"] },
      { "text": "studying", "normal": "study", "tags": ["Verb", "Gerund"] },
      { "text": "English", "normal": "english", "tags": ["Noun", "ProperNoun"] },
      { "text": "for", "normal": "for", "tags": ["Preposition"] },
      { "text": "5", "normal": "5", "tags": ["Value", "NumericValue", "Cardinal"] },
      { "text": "years", "normal": "year", "tags": ["Noun", "Plural", "Duration"] },
      { "text": ".", "normal": ".", "tags": ["Punctuation"] }
    ]
  ]
}
```

## Response Schema

### Token Object

| Field | Type | Description |
|-------|------|-------------|
| `text` | string | Original token text (as it appears in the sentence) |
| `normal` | string | Normalized form for dictionary lookup (lowercase, lemmatized) |
| `tags` | string[] | Part-of-speech and semantic tags for client-side filtering |

## Client-Side Filtering

Use the `tags` array to filter out unwanted word types before vocabulary lookup:

### Common Tags to Filter

**Numbers & Dates:**
- `Value`, `NumericValue`, `Cardinal`, `Ordinal`
- `Date`, `Year`, `Month`, `WeekDay`

**Function Words:**
- `Pronoun` - I, you, he, she, it, they, we
- `Copula` - is, are, was, were, be, been
- `Auxiliary` - have, has, had, will, would, can, could
- `Determiner` - the, a, an, this, that, these, those
- `Preposition` - in, on, at, to, from, with, for
- `Conjunction` - and, but, or, because, if

**Punctuation:**
- `Punctuation` - . , ! ? ; :

**Example Client Filter:**
```javascript
const filterTags = [
  'Pronoun', 'Copula', 'Auxiliary', 'Determiner', 
  'Preposition', 'Conjunction', 'Punctuation',
  'Value', 'NumericValue', 'Cardinal', 'Ordinal'
];

function shouldCheckVocabulary(token) {
  return !token.tags.some(tag => filterTags.includes(tag));
}

// Use normalized form for lookup
const wordsToCheck = tokens
  .filter(shouldCheckVocabulary)
  .map(t => t.normal);
```

## Common POS Tags

### Content Words (usually check these)
- `Noun`, `Verb`, `Adjective`, `Adverb`
- `ProperNoun` - names
- `Gerund` - verb+ing as noun
- `Infinitive` - base form of verb
- `PastTense`, `PresentTense`, `FutureTense`

### Function Words (usually skip these)
- `Pronoun`, `Copula`, `Auxiliary`
- `Determiner`, `Article` 
- `Preposition`, `Conjunction`

### Other
- `Punctuation`
- `Acronym`, `Abbreviation`
- `Emoji`, `Emoticon`, `HashTag`, `AtMention`, `Url`, `Email`

## Example Requests

### Basic Usage

```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/json" \
  -d '{
    "sentences": [
      "I love learning new words.",
      "This is amazing!"
    ]
  }'
```

### Single Sentence

```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/json" \
  -d '{
    "sentences": ["Hello world!"]
  }'
```

### Empty Array

```bash
curl -X POST http://localhost:8787 \
  -H "Content-Type: application/json" \
  -d '{
    "sentences": []
  }'
```

## Development

```bash
# Install dependencies
pnpm install

# Run locally
pnpm dev

# Deploy to Cloudflare
pnpm run deploy

# Run tests
pnpm test
```

## Error Handling

### 400 Bad Request
```json
{
  "error": "Invalid input: \"sentences\" field is required and must be an array"
}
```

### 405 Method Not Allowed
```json
{
  "error": "Method not allowed. Use POST."
}
```

## License

MIT
