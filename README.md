# AI Dev Assistant MCP Server

This is an MCP (Model Context Protocol) server that provides tools for code analysis, duplicate detection, and project statistics.

## Tools

- `detect_duplicates`: Finds exact duplicate files using SHA-256 hashes.
- `detect_fuzzy_duplicates`: Finds duplicate files by normalizing content (ignoring whitespace and comments).
- `get_project_stats`: Provides a breakdown of file counts by extension and total lines of code.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Build the project:
   ```bash
   npm run build
   ```

3. Configure Claude Desktop to use this server (see `claude_desktop_config.json` instructions).
