# Contributing to Edge Hush

Thank you for contributing to **Edge Hush**!

## Development Workflow

1. Fork or branch off `main`:
   ```bash
   git checkout -b feat/your-change
   ```
2. Install dependencies and start the local workbench:
   ```bash
   npm install
   npm run dev
   ```
3. Make sure all unit tests and strict TypeScript + Vite builds pass before opening a pull request:
   ```bash
   npm test
   npm run build
   ```

## Privacy & Architecture Guidelines

- Keep all inference, telemetry buffering, and storage strictly on-device (zero outbound network requests or raw message/keystroke inspection).
- Keep the engine (`src/engine/`) decoupled from React UI components (`src/components/`).
- Document any behavioral or mathematical threshold changes in [docs/BLUEPRINT.md](docs/BLUEPRINT.md) and [docs/ARCHITECTURE_REVIEW.md](docs/ARCHITECTURE_REVIEW.md).
