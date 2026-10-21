// Runs before every test file (vitest.config.ts setupFiles): swaps
// constants.ts for test-support/fixed-constants.ts everywhere, in the code
// under test as well as the tests. Configuration is live data; tests must not
// depend on it. Test-only.
import { vi } from "vitest";

vi.mock("../constants.js", () => import("./fixed-constants.js"));
