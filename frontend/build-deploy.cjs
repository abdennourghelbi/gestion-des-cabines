const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const TARGET_DIR = 'C:\\Clinix_Secretaire';
const RELEASE_UNPACKED_DIR = path.join(__dirname, 'release', 'win-unpacked');

async function run() {
  console.log("\n=======================================================");
  console.log(" 🚀 LANCEMENT DU DÉPLOIEMENT AUTOMATISÉ ZERO-HANDS 🚀 ");
  console.log("=======================================================\n");

  // 1. FORCE KILL PREVIOUS INSTANCES
  console.log("[1/5] 💀 Kill des processus zombies...");
  const processesToKill = ['Clinix.exe', 'electron.exe'];
  let killedAny = false;
  for (const proc of processesToKill) {
    try {
      execSync(`taskkill /F /IM ${proc} /T`, { stdio: 'ignore' });
      console.log(`  ✔️ Processus ${proc} tué.`);
      killedAny = true;
    } catch (e) {
      // Ignore silence if process is not found
    }
  }
  if (!killedAny) console.log("  ✔️ Aucun processus en cours d'exécution.");

  // Attendre 1.5 secondes que Windows libère complètement les locks fichiers
  await new Promise(resolve => setTimeout(resolve, 1500));

  // 2. HARD CLEANUP
  console.log("\n[2/5] 🧹 Nettoyage en force des dossiers...");
  const dirsToClean = ['dist', 'release'];
  for (const dir of dirsToClean) {
    const dirPath = path.join(__dirname, dir);
    if (fs.existsSync(dirPath)) {
      try {
        fs.rmSync(dirPath, { recursive: true, force: true });
        console.log(`  ✔️ Dossier local /${dir} supprimé.`);
      } catch (e) {
        console.error(`  ⚠️ Attention: Impossible de supprimer /${dir}. Assurez-vous qu'aucun terminal n'est ouvert dans ce dossier.`);
      }
    }
  }

  // Cleanup cible C:\Clinix_Secretaire
  if (fs.existsSync(TARGET_DIR)) {
    const files = fs.readdirSync(TARGET_DIR);
    for (const file of files) {
      if (file.toLowerCase() !== 'config.json') {
        const p = path.join(TARGET_DIR, file);
        try {
          fs.rmSync(p, { recursive: true, force: true });
        } catch (e) {
           console.error(`  ⚠️ Attention: Impossible de supprimer ${p}. Ce fichier est peut-être verrouillé.`);
        }
      }
    }
    console.log(`  ✔️ Dossier cible ${TARGET_DIR} nettoyé (config.json conservé).`);
  } else {
    fs.mkdirSync(TARGET_DIR, { recursive: true });
    console.log(`  ✔️ Dossier cible ${TARGET_DIR} créé.`);
  }

  // 3. COMPILE FRONTEND
  console.log("\n[3/5] 📦 Compilation du code source React (Vite)...");
  try {
    execSync('npm run build', { stdio: 'inherit' });
    console.log("  ✔️ Frontend compilé avec succès.");
  } catch (e) {
    console.error("\n❌ ÉCHEC DE LA COMPILATION VITE. Consultez les erreurs ci-dessus.");
    process.exit(1);
  }

  // 4. PACKAGE ELECTRON
  console.log("\n[4/5] ⚡ Création de l'exécutable (Electron Builder)...");
  try {
    // --dir package l'app non compressée, parfait pour le PC courant
    execSync('npx electron-builder --dir', { stdio: 'inherit' });
    console.log("  ✔️ Application Electron générée dans le dossier release.");
  } catch (e) {
    console.error("\n❌ ÉCHEC DE LA GÉNÉRATION ELECTRON BUILDER.");
    process.exit(1);
  }

  // 5. DEPLOY TO TARGET
  console.log(`\n[5/5] 🚚 Déploiement direct vers ${TARGET_DIR}...`);
  try {
    // Fonction récursive stricte pour copier
    function copyRecursiveSync(src, dest) {
      const stats = fs.statSync(src);
      if (stats.isDirectory()) {
        if (!fs.existsSync(dest)) fs.mkdirSync(dest);
        fs.readdirSync(src).forEach(child => {
          copyRecursiveSync(path.join(src, child), path.join(dest, child));
        });
      } else {
        fs.copyFileSync(src, dest);
      }
    }

    if (fs.existsSync(RELEASE_UNPACKED_DIR)) {
      copyRecursiveSync(RELEASE_UNPACKED_DIR, TARGET_DIR);
      console.log(`  ✔️ Copie physique vers ${TARGET_DIR} réussie !`);
    } else {
      console.error(`\n❌ ÉCHEC : Le dossier ${RELEASE_UNPACKED_DIR} est introuvable après la compilation.`);
      process.exit(1);
    }
  } catch (e) {
    console.error("\n❌ ÉCHEC DU DÉPLOIEMENT : Erreur de copie de fichiers.", e.message);
    process.exit(1);
  }

  console.log("\n=======================================================");
  console.log(" 🎉 ZERO-HANDS DÉPLOIEMENT TERMINÉ AVEC SUCCÈS ! 🎉 ");
  console.log("=======================================================\n");
  console.log(`Il ne te reste plus qu'à double-cliquer sur le raccourci Secrétaire sur ton Bureau.`);
  console.log(`Ou lancer l'application directement : ${path.join(TARGET_DIR, 'Clinix.exe')}\n`);
}

run();
