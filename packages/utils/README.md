# Utility function collection

Central cross-package collection of non-standard utility functions for strings, arrays, math, colors and many more. App-only helpers that are specific to the web app live in `apps/web/src/platform/utils` instead.

## Installation

`@maw/utils` is a private workspace package. Reference it with the workspace
protocol from the consuming package:

```json
{
  "dependencies": {
    "@maw/utils": "workspace:*"
  }
}
```
