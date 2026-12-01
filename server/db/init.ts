// ============================================================
// EER RecyclePro — Legacy DB init (backward compat)
// Lazy initialization to support both SQLite and PostgreSQL
// ============================================================

import { getDb, getDbAsync, closeDb } from './index';

let _dbInstance: any = null;
let _dbReady: Promise<any> | null = null;

async function getDbInstance(): Promise<any> {
  if (_dbInstance) return _dbInstance;
  if (_dbReady) return _dbReady;

  _dbReady = (async () => {
    try {
      // Try async init first (PostgreSQL)
      _dbInstance = await getDbAsync();
      console.log('✅ DB adapter initialized (async)');
      return _dbInstance;
    } catch {
      // Fall back to sync SQLite
      _dbInstance = getDb();
      console.log('✅ DB adapter initialized (sync/SQLite)');
      return _dbInstance;
    }
  })();

  return _dbReady;
}

// Export per backward compatibility
export { _dbInstance as db, closeDb };
export default getDbInstance;
