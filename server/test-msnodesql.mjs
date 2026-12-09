import sql from 'mssql/msnodesqlv8.js';
const pool = new sql.ConnectionPool({
  server: 'localhost',
  database: 'UniversityERP',
  user: 'erp_app',
  password: 'ErpApp_2026!Strong',
  driver: 'msnodesqlv8',
  options: { trustedConnection: false, trustServerCertificate: true, encrypt: false }
});
try {
  await pool.connect();
  const r = await pool.request().query('SELECT DB_NAME() AS db, COUNT(*) AS tables FROM sys.tables');
  console.log(r.recordset);
} catch (e) { console.error(e); process.exitCode = 1; } finally { await pool.close().catch(()=>{}); }

