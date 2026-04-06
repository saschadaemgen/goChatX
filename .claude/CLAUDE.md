# SimpleGoX Chat - Claude Code Instructions

## Project

SimpleGoX Chat is an embeddable E2E-encrypted support chat widget for websites.
Built on the Matrix protocol using matrix-js-sdk with vodozemac WASM crypto.

Like Intercom or LiveChat, but with real end-to-end encryption via Matrix.
Successor to GoChat (SimpleX) by IT and More Systems.

- Protocol: Matrix Client-Server API v1.18
- SDK: matrix-js-sdk (Apache-2.0)
- Crypto: @matrix-org/matrix-sdk-crypto-wasm (vodozemac compiled to WASM)
- License: Apache-2.0
- Author: Sascha Daemgen, IT and More Systems, Recklinghausen

## How It Works

1. Site owner embeds a script tag on their website
2. Visitor clicks floating chat bubble
3. Widget creates a temporary Matrix account (token-based registration)
4. E2E-encrypted chat room is created between visitor and operator
5. Operator receives messages in ANY Matrix client (Element, SimpleGoX Terminal, etc.)
6. Visitor needs no app, no account, no registration

## Design Philosophy

- Study GoChat (SimpleX version) for UX patterns - then improve
- Study Chatterbox (Element, dead) for architecture ideas - avoid their mistakes
- NEVER use deprecated Matrix libraries (libolm, Hydrogen, matrix-react-sdk)
- ALWAYS use vodozemac via matrix-sdk-crypto-wasm for all cryptography
- Target: single JS file under 150 KB gzipped
- The widget must work on ANY website without conflicts

## Tech Stack

| Component | Choice |
|---|---|
| Language | TypeScript |
| UI Framework | Svelte |
| Matrix SDK | matrix-js-sdk |
| Crypto | @matrix-org/matrix-sdk-crypto-wasm |
| Build | Vite + esbuild |
| Isolation | Shadow DOM |
| Auth | Token-based registration (MSC3231) |
| Output | Single IIFE file for CDN distribution |

## Project Structure

```
SimpleGoX-Chat/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── index.ts                # Entry point, widget loader
│   ├── widget/                 # Svelte UI components
│   ├── matrix/                 # Matrix client, registration, crypto
│   ├── config/                 # Default configuration
│   └── styles/                 # CSS theming
├── token-backend/              # Token issuing microservice
├── dist/                       # Build output (sgx-chat.js)
└── tests/
```

## Rules (NON-NEGOTIABLE)

### Git
- Conventional Commits ONLY: feat(scope): description
- Valid scopes: widget, matrix, crypto, config, build, docs, ci
- NEVER push to remote
- NEVER change version numbers without permission

### Code Style
- NEVER use em dashes (---) - use hyphens or rewrite
- All code, comments, documentation in English
- TypeScript strict mode
- NEVER use `any` type - always explicit types
- NEVER use placeholder or demo data

### Security
- ONLY use @matrix-org/matrix-sdk-crypto-wasm for crypto
- NEVER use libolm
- NEVER store keys in localStorage (use in-memory only for ephemeral sessions)
- NEVER use innerHTML with unsanitized input
- ALL message content must be sanitized before DOM insertion
- Widget runs in Shadow DOM to isolate from host page

### Matrix
- Use initRustCrypto() for crypto initialization
- Use MatrixClient.getCrypto() (NOT the deprecated .crypto property)
- Token-based registration, NOT Guest Access (disabled on matrix.org)
- Verify homeserver capabilities before connecting

## Test Homeserver

- Homeserver: https://matrix.simplego.dev (Tuwunel 1.5.1)
- Admin user: @sash710:simplego.dev
- Registration: token-based (currently closed, configure for widget testing)

## References

- GoChat (predecessor): https://github.com/saschadaemgen/GoChat
- matrix-js-sdk: https://github.com/matrix-org/matrix-js-sdk
- matrix-sdk-crypto-wasm: https://github.com/matrix-org/matrix-sdk-crypto-wasm
- Chatterbox (dead, architecture ref): https://github.com/element-hq/chatterbox
- Token Registration: Matrix Spec v1.2, MSC3231
