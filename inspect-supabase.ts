import dotenv from 'dotenv';
dotenv.config();

async function main() {
  const projectRef = "mkuhsyvobyfeincoqksv";
  const serviceKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1rdWhzeXZvYnlmZWluY29xa3N2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDIxODM1MCwiZXhwIjoyMDk5Nzk0MzUwfQ.HghRajyztSSDoyiU2lbSqWX9V9sTnJtYPxOuVfYljpc";

  const supabaseUrl = `https://${projectRef}.supabase.co/rest/v1/referrals?select=*&limit=3`;
  console.log(`Fetching: ${supabaseUrl}`);

  const res = await fetch(supabaseUrl, {
    headers: {
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`
    }
  });

  if (!res.ok) {
    console.error('Failed to fetch:', await res.text());
    return;
  }

  const data = await res.json();
  console.log(JSON.stringify(data, null, 2));
}

main();
