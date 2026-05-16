import 'reflect-metadata'
import AppDataSource from './data-source'

async function main() {
  await AppDataSource.initialize()
  const migrations = await AppDataSource.runMigrations({ transaction: 'all' })
  if (migrations.length === 0) {
    console.log('No pending migrations.')
  } else {
    console.log(`Ran ${migrations.length} migration(s):`)
    migrations.forEach((m) => console.log(` - ${m.name}`))
  }
  await AppDataSource.destroy()
}

main().catch((err) => {
  console.error('Migration failed:', err)
  process.exit(1)
})
