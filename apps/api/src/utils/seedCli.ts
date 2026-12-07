import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedDemoEnvironment, DEMO_PASSWORD } from './seedDemo.js';

async function run() {
  try {
    await connectDatabase();
    await seedDemoEnvironment(true);
    console.log('\n============================================================');
    console.log('WorkSphere Demo Environment Seeded: NovaTech Solutions');
    console.log('============================================================');
    console.log(`Org Admin : alex.morgan@novatech.demo     | ${DEMO_PASSWORD}`);
    console.log(`Manager 1 : sarah.chen@novatech.demo      | ${DEMO_PASSWORD}`);
    console.log(`Manager 2 : marcus.vance@novatech.demo    | ${DEMO_PASSWORD}`);
    console.log(`Employee  : elena.rostova@novatech.demo   | ${DEMO_PASSWORD}`);
    console.log('============================================================\n');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

run();
