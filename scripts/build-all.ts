import { execSync } from 'child_process';

console.log('🏗️  Inizio compilazione dell\'applicazione...');

try {
  console.log('\n[1/3] Compilazione Frontend (Vite build)...');
  execSync('npm run build', { stdio: 'inherit' });
  console.log('✅ Frontend compilato con successo.');

  console.log('\n[2/3] Verifica dei tipi Frontend (tsc)...');
  execSync('npx tsc --noEmit', { stdio: 'inherit' });
  console.log('✅ Type-check Frontend superato.');

  console.log('\n[3/3] Verifica dei tipi Backend (tsc server)...');
  execSync('npx tsc -p tsconfig.server.json --noEmit', { stdio: 'inherit' });
  console.log('✅ Type-check Backend superato.');

  console.log('\n🎉 Compilazione completa eseguita con successo!');
} catch (error) {
  console.error('\n❌ Compilazione fallita a causa di errori.');
  process.exit(1);
}
