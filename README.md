# Address Validation API

A backend API that validates and standardizes US property addresses using the Smarty API.

## Quickstart

```bash
yarn install
cp .env.example .env   # then add your Smarty credentials
yarn dev
```

## Prerequisites

### For Local Development

- **Node.js** 20+
- **Yarn** package manager
- **Smarty API credentials** (Auth ID and Auth Token)

### For Docker (optional)

- **Docker** installed and running
- **Smarty API credentials** (Auth ID and Auth Token)

Docker is optional; local Yarn is the simplest way to run the service.

## Environment Setup

```bash
cp .env.example .env
```

Edit `.env` and add your Smarty API credentials.

## Running Locally with Yarn

### 1. Install Dependencies

```bash
yarn install
```

### 2. Build the Project

```bash
yarn build
```

### 3. Run the Service

```bash
yarn start
```

The service will start on `http://localhost:3000` (or the port specified in your `.env` file).

### 4. Run Tests

```bash
# Run all tests
yarn test

# Run tests in watch mode
yarn test:watch
```

### 5. Development Mode (with hot reload)

```bash
yarn dev
```

## Running with Docker

### 1. Build the Docker Image

```bash
yarn docker:build
```

Or manually:

```bash
docker build -t address-validation .
```

### 2. Run the Service

```bash
yarn docker:run
```

Or manually:

```bash
docker run -p 3000:3000 --env-file .env address-validation
```

The service will be available at `http://localhost:3000`.

### 3. Run Tests in Docker

```bash
# Run all tests
yarn docker:test

# Run tests in watch mode
yarn docker:test:watch
```

Or manually:

```bash
# Run tests once
docker run --env-file .env address-validation yarn test

# Run tests in watch mode
docker run -it --env-file .env address-validation yarn test:watch
```

## API Usage

### Endpoint

**POST** `/validate-address`

### Request

```bash
curl -X POST http://localhost:3000/validate-address \
  -H "Content-Type: application/json" \
  -d '{"address": "1600 Pennsylvania Ave NW, Washington, DC 20500"}'
```

### Response (valid address)

```json
{
  "status": "valid",
  "address": {
    "number": "1600",
    "street": "Pennsylvania Ave NW",
    "city": "Washington",
    "state": "DC",
    "zipCode": "20500-0005"
  },
  "original": "1600 Pennsylvania Ave NW, Washington, DC 20500",
  "uspsDeliverable": true
}
```

### Response (missing secondary)

```json
{
  "status": "corrected",
  "address": {
    "number": "350",
    "street": "5th Ave",
    "city": "New York",
    "state": "NY",
    "zipCode": "10118-0110"
  },
  "original": "350 5th Ave, New York, NY 10118",
  "warnings": ["MISSING_SECONDARY_REQUIRED"],
  "needsSecondary": true,
  "uspsDeliverable": false
}
```

Optional fields: `secondary`, `warnings`, `needsSecondary` appear when applicable.

### Status Values

- `valid` - Standardized address matches input (no meaningful corrections)
- `corrected` - Standardized address differs from input (typos fixed, ZIP+4 added, directional added, etc.)
- `unverifiable` - Address could not be verified

## Troubleshooting

- Ensure `.env` file exists with valid `SMARTY_AUTH_ID` and `SMARTY_AUTH_TOKEN`
- For Docker, use `--env-file .env` flag
- If port 3000 is in use, change `PORT` in `.env`

## Design Notes

- This service is intentionally small and focused. The goal was not to build a full address system, but to design a clear, defensible validation boundary around a real-world provider.

- The API accepts free-form address input and treats the external provider (Smarty) as the source of truth for parsing, normalization, and validation. The service itself does not attempt to “guess” or re-interpret addresses beyond what the provider returns.

- Address validity is modeled separately from deliverability. An address can be real and well-formed while still not being deliverable by USPS (for example, non-postal or vacant addresses).

- The enhanced_match field is used as the primary signal to determine whether an address is postal, non-postal, or not matched at all. USPS-specific signals (DPV codes and footnotes) are only applied when the address is actually a postal match.

- Secondary unit handling (apartments/suites) is treated explicitly, distinguishing between cases where a unit is required for delivery versus cases where it is optional or unrecognized.

- The mapping logic is isolated behind a provider interface so that validation rules and API behavior remain stable even if the underlying address provider changes.

- Validation results are intentionally coarse (valid, corrected, unverifiable) to keep the API easy to reason about, with additional context exposed via warnings and metadata when needed.

- Unit tests cover the full rule matrix using mocked provider responses. A small integration test verifies the end-to-end request/response flow without relying on live external credentials.

## AI Assistance

AI assistants were used intentionally as part of the development process. ChatGPT was used to reason through edge cases, interpret provider-specific signals, and stress-test validation rules. Claude Code was used for project scaffolding, initial boilerplate generation, and code review during refactoring.
All validation logic, rule composition, and final implementation decisions were designed, verified, and tested manually to ensure correctness and clarity.
