import sql from 'mssql/msnodesqlv8.js';

const configs = [
  {
    connectionString: 'Driver={ODBC Driver 17 for SQL Server};Server=localhost;Database=UniversityERP;Trusted_Connection=Yes;TrustServerCertificate=Yes;',
  },
  {
    connectionString: 'Driver={ODBC Driver 18 for SQL Server};Server=localhost;Database=UniversityERP;Trusted_Connection=Yes;TrustServerCertificate=Yes;',
  },
  {
    server: 'localhost',
    database: 'UniversityERP',
    driver: 'ODBC Driver 17 for SQL Server',
    options: { trustedConnection: true, trustServerCertificate: true, encrypt: false },
  },
];

for (const [i, cfg] of configs.entries()) {
  const pool = new sql.ConnectionPool(cfg);
  try {
    await pool.connect();
    const r = await pool.request().query('SELECT DB_NAME() AS db');
    console.log('OK config', i, r.recordset);
    await pool.close();
  } catch (e) {
    console.log('FAIL config', i);
    console.log('message:', e.message);
    console.log('code:', e.code);
    console.log('keys:', Object.keys(e));
    console.log('errors:', e.errors);
    try { await pool.close(); } catch {}
  }
}
