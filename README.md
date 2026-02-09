# Claude Usage Monitor

A Next.js dashboard for monitoring Claude AI usage across multiple accounts.

## Tech Stack

- Next.js 16 (App Router)
- SQLite + Prisma
- Shadcn/ui + TanStack Table
- Node-cron for scheduled tasks

## Setup

```bash
# Install dependencies
pnpm install

# Generate Prisma client
npx prisma generate

# Initialize database
npx prisma db push

# Start development server
pnpm dev
```

## Features

- Monitor 5-hour and 7-day usage cycles for multiple Claude accounts
- Automatic usage fetching every 5 minutes
- Usage trends visualization per account
- Proxy support for API requests
- Automatic cookie refresh from Set-Cookie headers

## Configuration

Add accounts via the web interface with:
- Account name
- Headers JSON (must include `cookie` with `lastActiveOrg`)
- Optional proxy (`host:port:user:pass`)

## Testing

```bash
# Test API functionality
node test-claude-api.js
```

## License

MIT
