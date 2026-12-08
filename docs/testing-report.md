# Testing report
Run ./mvnw -B -ntp verify (MySQL required; CI provisions one). Local Maven dependency resolution was blocked by network; CI is necessary. Frontend lint/build passed during implementation; browser smoke script frontend/tests/enterprise_smoke.py requires Playwright Chromium and Vite. k6 scripts/enterprise-smoke.js is test-only and requires an authorized demo JWT. No test count, latency or throughput is claimed until CI or tool output establishes it. See pull request checks for actual results.

## Verified CI evidence
GitHub Actions run 48008456129 (first enterprise candidate, fdea615755189ec6676c67d4c6187c6e0afe5fbd): Maven verify BUILD SUCCESS; 56 tests, zero failures, errors or skips, including 12 new enterprise tests. Frontend npm ci, lint and build succeeded. The new browser smoke workflow exercises mock API data at 320, 390, 768 and 1440 CSS pixels; check the latest PR run for its result. Mock UI checks are not end-to-end real banking tests.
