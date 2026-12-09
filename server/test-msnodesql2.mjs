import sql from 'mssql/msnodesqlv8.js';
const pool = new sql.ConnectionPool({
  server: 'localhost',
  database: 'UniversityERP',
  driver: 'msnodesqlv8',
  options: { trustedConnection: true, trustServerCertificate: true, encrypt: false }
});
try {
  await pool.connect();
  const r = await pool.request().query('SELECT DB_NAME() AS db, COUNT(*) AS tables FROM sys.tables');
  console.log(r.recordset);
} catch (e) { console.error('ERR', e); process.exitCode = 1; } finally { await pool.close().catch(()=>{}); }
