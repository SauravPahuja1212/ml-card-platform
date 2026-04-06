# 06 Tests, Packaging, and Extension Playbook

## 1. Test suite coverage

Primary tests:

- [tests/unit/client.test.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/tests/unit/client.test.ts)
- [tests/unit/hooks.test.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/tests/unit/hooks.test.ts)

What they protect:

1. tenant injection in both event and decision payloads
2. transport error semantics (`SidecarError` status/body)
3. scope-safety alias behavior (`isScopeSafe`)

## 2. Build and package files

- [package.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/package.json): scripts, peer deps, Jest setup
- [tsconfig.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/tsconfig.json): SDK build compiler settings
- [tsconfig.test.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/tsconfig.test.json): test compile settings
- [__mocks__/until-async.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/__mocks__/until-async.js): MSW/Jest compatibility shim

## 3. Current testing gaps to be aware of

1. no direct unit tests for `useAIJourneyAdapter` orchestration internals
2. no explicit tests for debounce/cache/stale response race scenarios in hooks
3. transpiled test artifact ([client.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/tests/unit/client.test.js)) can drift from TS source and should not be edited directly

## 4. Recommended additional tests (next iteration)

1. hook race test: older delayed response should be dropped via sequence id
2. cache TTL test: repeated request within TTL returns cached decision
3. adapter cooldown test: second actionable hint suppressed until cooldown expiry
4. adapter disabled test: no decision calls when feature toggles/session disabled

## 5. Extension playbook

When adding SDK behavior:

1. update contracts in `types.ts` additively
2. implement transport behavior in `client.ts`/`http.ts` if needed
3. implement runtime behavior in hooks/adapter with no-op disabled mode preserved
4. add/adjust unit tests
5. run:

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk
npm test -- --runInBand
npm run build
```

## 6. Release safety checklist

1. public exports remain stable in [src/index.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/index.ts)
2. no breaking change in required config fields
3. no regression in scope safety behavior
4. no regression in disabled-mode no-op behavior
5. README and deep-dive docs updated for new API/behavior
