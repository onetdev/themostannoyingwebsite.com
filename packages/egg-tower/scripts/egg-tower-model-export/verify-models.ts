/**
 * Verifies every Egg Tower GLB: parses, has non-empty bounds, sits on its
 * base, and keeps the node/material contract the runtime binds to.
 *
 * Run with: pnpm --filter @maw/egg-tower run verify:egg-tower-models
 */
import { MODEL_NAMES } from './model-manifest';
import { verifyEggTowerModels } from './verify-model-contracts';

async function main(): Promise<void> {
  const issues = await verifyEggTowerModels(({ file, size }) => {
    console.log(
      `${file.padEnd(18)} ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}`,
    );
  });

  if (issues.length > 0) {
    console.error(`\n${issues.length} model contract issue(s):`);
    for (const issue of issues) {
      console.error(`  - ${issue}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log(
    `Verified ${MODEL_NAMES.length}/${MODEL_NAMES.length} GLBs (bounds, pivots, nodes, materials)`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
