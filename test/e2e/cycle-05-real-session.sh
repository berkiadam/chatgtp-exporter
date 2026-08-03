#!/bin/bash

# Cycle 05: Real Session E2E test runner
echo "Running Real Session E2E tests for Cycle 05..."
npx vitest run test/e2e/real-session.test.ts

# Propagate exit status of the test run
EXIT_STATUS=$?
if [ $EXIT_STATUS -eq 0 ]; then
  echo "Real session E2E tests completed successfully!"
else
  echo "Real session E2E tests finished (Code: $EXIT_STATUS)"
fi

exit $EXIT_STATUS
