import sql from 'mssql/msnodesqlv8.js';
const configs = [
  'Driver={ODBC Driver 17 for SQL Server};Server=localhost;Database=UniversityERP;UID=erp_app;PWD=ErpApp_2026!Strong;TrustServerCertificate=Yes;',
  'Driver={ODBC Driver 18 for SQL Server};Server=localhost;Database=UniversityERP;UID=erp_app;PWD=ErpApp_2026!Strong;TrustServerCertificate=Yes;Encrypt=No;',
];
for (const [i, connectionString] of configs.entries()) {
  const pool = new sql.ConnectionPool({ connectionString });
  try {
    await pool.connect();
    const r = await pool.request().query('SELECT DB_NAME() AS db, SUSER_SNAME() AS login_name');
    console.log('OK', i, r.recordset);
  } catch (e) {
    console.log('FAIL', i, e.message, e.code, Object.keys(e));
  } finally { await pool.close().catch(()=>{}); }
}
