// test-db.cjs
require('dotenv').config();
const { Client } = require('pg');

const client = new Client({
  connectionString: process.env.DATABASE_URL,
});

(async () => {
  try {
    await client.connect();
    console.log('✅ Conexión exitosa a PostgreSQL:', process.env.DATABASE_URL);
    const res = await client.query('SELECT NOW()');
    console.log('📅 Hora actual en la base:', res.rows[0]);
  } catch (err) {
    console.error('❌ Error conectando a la base:', err.message);
  } finally {
    await client.end();
    process.exit(0);
  }
})();
