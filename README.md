# Voting Verification MVP

A minimal voter verification web app: users upload a voter ID image and a selfie, then see a success or failure result. Built with Express, EJS, and client-side validation.

## Prerequisites

- [Node.js](https://nodejs.org/) (v14 or later)

## Setup

```bash
npm install
```

## Run

```bash
npm start
```

Then open **http://localhost:3000** in your browser.

## Pages & flow

| Page        | URL    | Description |
|------------|--------|-------------|
| Home       | `GET /` | Form to upload **Voter ID** and **Selfie** (images only, max 10MB each). |
| Result     | After `POST /verify` | EJS result page: success or failure message and a link back to the form. |
| 404        | Any unknown URL | Same result layout with “Page not found.” |

- **Client-side:** File type (JPEG, PNG, GIF, WebP) and size checks; loading state on submit.
- **Server-side:** Image-only uploads, 10MB limit, and validation that both files are present. All outcomes (success, validation error, 404, server error) render the same result view.

## Run demo tests

With the server already running in another terminal:

```bash
node test-demo.js
```

Expected: **15 passed, 0 failed** (home, static assets, verify with/without files, 404).

## Project structure

```
├── .gitignore          # Ignores node_modules/ and uploads/
├── app.js              # Express server, routes, multer, EJS
├── package.json
├── README.md
├── test-demo.js        # Automated demo tests
├── uploads/            # Uploaded images (created on first run)
├── views/
│   └── result.ejs      # Result page (success / failure / error)
└── public/
    ├── index.html      # Verification form
    ├── styles.css      # Form + result + loading styles
    └── app-client.js   # Client validation & loading UI
```

## License

ISC
