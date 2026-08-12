require('dotenv').config();

// CLI wrapper around lib/probe. For an OnPremise destination this only works
// inside CF — run it with:
//   cf ssh iprosis-pr-agent -c "cd /home/vcap/app && node tools/probe.js"
// or just hit GET /api/probe through the tunnel.
const { probe } = require('../lib/probe');

(async () => {
  const r = await probe();
  console.log(`Probing ${r.servicePath}/${r.entitySet} via SAP_MODE=${r.mode}\n`);

  if (r.metadata) {
    console.log(
      `EntityType: ${r.metadata.entityType || '(not matched — showing all properties)'}`
    );
    console.log(`${r.metadata.properties.length} properties:`);
    for (const p of r.metadata.properties) {
      console.log(`  ${p.name.padEnd(40)} ${p.type}`);
    }
  } else {
    console.error(`$metadata failed: ${r.errors.metadata}`);
  }

  console.log('\n--- one sample row ---');
  if (r.sampleRow) {
    console.log(JSON.stringify(r.sampleRow, null, 2));
    console.log(`\nKeys present: ${r.sampleKeys.join(', ')}`);
  } else {
    console.error(r.errors.sampleRow);
  }

  if (r.guesses) {
    console.log('\n--- lib/fields.js guesses vs reality ---');
    for (const g of r.guesses) {
      console.log(`  ${g.ok ? 'OK  ' : 'WRONG'} ${g.logical.padEnd(18)} ${g.guessed}`);
    }
    const wrong = r.guesses.filter((g) => !g.ok);
    console.log(
      wrong.length
        ? `\n${wrong.length} field(s) need correcting in lib/fields.js.`
        : '\nAll guesses correct — no changes needed.'
    );
  }

  process.exit(r.sampleRow || r.metadata ? 0 : 1);
})();
