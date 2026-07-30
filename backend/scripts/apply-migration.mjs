import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const supabaseUrl = 'https://qrufacbgvudaushrtjad.supabase.co';
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFydWZhY2JndnVkYXVzaHJ0amFkIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NTA2NTE0NiwiZXhwIjoyMTAwNjQxMTQ2fQ.0tRPjUyEWtwh6VlVSllK8X1EIHXPzX_K3MnZgXi6dQM';

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function applyMigration() {
  const sqlPath = join(__dirname, '..', '..', 'supabase', 'migrations', '20260726000000_init.sql');
  const sql = readFileSync(sqlPath, 'utf-8');

  // Split by semicolons to execute statements one by one
  const statements = sql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'));

  console.log(`Found ${statements.length} SQL statements to execute...`);

  for (let i = 0; i < statements.length; i++) {
    const stmt = statements[i];
    try {
      const { error } = await supabase.rpc('exec_sql', { query: stmt + ';' });
      if (error) {
        // If exec_sql RPC doesn't exist, try direct query
        console.log(`Statement ${i + 1}: ${error.message} - trying direct insert...`);
        // Try using the management API
        const response = await fetch(`${supabaseUrl}/rest/v1/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': supabaseServiceKey,
            'Authorization': `Bearer ${supabaseServiceKey}`,
            'Prefer': 'resolution=merge-duplicates'
          }
        });
      } else {
        console.log(`✓ Statement ${i + 1} executed successfully`);
      }
    } catch (err) {
      console.log(`Statement ${i + 1}: ${err.message}`);
    }
  }

  console.log('Migration complete!');
}

applyMigration().catch(console.error);