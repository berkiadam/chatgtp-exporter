#!/bin/bash

# Cycle 02: API client E2E test runner
echo "Running E2E tests for Cycle 02..."
npx vitest run test/e2e/api-client.test.ts

# Propagate exit status of the test run
EXIT_STATUS=$?
if [ $EXIT_STATUS -eq 0 ]; then
  echo "E2E tests passed successfully!"
else
  echo "E2E tests failed with exit code: $EXIT_STATUS"
fi

exit $EXIT_STATUS
