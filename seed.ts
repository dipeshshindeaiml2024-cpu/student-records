import { initializeStore, seedSampleRecords } from './store/studentStore.ts';

async function runSeed(): Promise<void> {
  try {
    await initializeStore();
    const result = await seedSampleRecords();
    console.log(
      `Seed complete: ${result.inserted} inserted, ${result.updated} updated, ${result.total} total records in data/students.json.`,
    );
  } catch (err) {
    console.error(`Seed failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}

void runSeed();
