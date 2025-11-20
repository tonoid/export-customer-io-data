# Customer.io Data Exporter

Node.js scripts to export data from Customer.io workspaces to JSON files.

## Scripts

- `exportSnippets.js` - Export all snippets
- `exportSegments.js` - Export all segments (with full details)

## Requirements

- Node.js (uses native `https` and `fs` modules, no dependencies)
- Customer.io **APP API KEY** (not Site ID/Tracking API Key)

### Get Your APP API KEY

1. Go to Customer.io Settings
2. Navigate to: **Account Settings → API Credentials → App API Keys**
3. Create or copy an existing App API Key

## Usage

### Export Snippets

```bash
node exportSnippets.js <APP_API_KEY>

# With options
node exportSnippets.js <APP_API_KEY> --region=eu --output=my-snippets.json --verbose

# Using environment variable
CUSTOMERIO_API_KEY=your_key node exportSnippets.js
```

**Output:** `customerio-snippets.json` (default)

### Export Segments

```bash
node exportSegments.js <APP_API_KEY>

# With options
node exportSegments.js <APP_API_KEY> --region=eu --output=my-segments.json --verbose

# Using environment variable
CUSTOMERIO_API_KEY=your_key node exportSegments.js
```

**Output:** `customerio-segments.json` (default)

Fetches full segment details including filters, conditions, and metadata.

## Options

All scripts support the same options:

| Option | Description | Default |
|--------|-------------|---------|
| `--region=<us\|eu>` | API region | `us` |
| `--output=<filename>` | Output JSON file | `customerio-{type}.json` |
| `--verbose` | Detailed logging | off |

## Output Format

Each export creates a JSON file with:

```json
{
  "exported_at": "2025-11-20T10:30:00.000Z",
  "region": "us",
  "total_<type>": 42,
  "<type>": [
    // Array of exported items
  ]
}
```

## Features

- ✅ Automatic pagination handling
- ✅ Rate limiting protection (10 req/sec)
- ✅ Progress indicators
- ✅ Error handling with descriptive messages
- ✅ No external dependencies
- ✅ Works with both US and EU regions

## Notes

- **Segments export** fetches detailed info for each segment (slower but complete)
- **Snippets export** includes all liquid snippets from your workspace
- All scripts handle pagination automatically
- Rate limiting delays are built-in (120ms between requests)

## License

MIT
