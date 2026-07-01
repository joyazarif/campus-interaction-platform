# Frontend

This directory contains the React + Vite client for the Campus Interaction Platform.

## Local Development

```bash
cd frontend
npm install
npm run dev
```

The app expects:

- GraphQL API: `http://localhost:4000`
- Socket.IO server: `http://localhost:3000`

## Production Build

```bash
cd frontend
npm run build
```

## Notes

- The frontend uses TypeScript, Tailwind CSS, Socket.IO Client, and `graphql-request`.
- For project-level documentation, see the root [`README.md`](../README.md).
