# Guide d'Installation sur Site (Terrain) : Déploiement de Clinix

Ce guide est votre feuille de route lorsque vous êtes physiquement chez le client (le médecin) pour déployer le système de bout en bout sur le réseau local (LAN).

---

## ÉTAPE 1 : CONFIGURATION RÉSEAU (L'IP FIXE DU DOCTEUR)

L'ordinateur du docteur agit comme le **Serveur Central**. 

> [!CAUTION]
> **Pourquoi une IP Fixe est-elle VITALE ?** 
> Par défaut, les routeurs (modems) réattribuent des adresses IP aléatoires (DHCP) à chaque redémarrage de l'ordinateur ou du modem. Si l'IP du docteur change (ex: passe de `192.168.1.4` à `192.168.1.15`), **le PC de la secrétaire et tous les smartphones des patients perdront instantanément la connexion à la base de données** ("Erreur 404" ou "Network Timeout").

**Comment configurer l'IP fixe (Méthode Recommandée via le Routeur) :**
C'est la méthode la plus professionnelle pour éviter les conflits d'adresses sur le réseau.
1. Connectez-vous à l'interface du routeur du cabinet (généralement `http://192.168.1.1` ou `192.168.8.1`).
2. Allez dans les paramètres **DHCP** ou **LAN Settings** > **DHCP Static IP / MAC Binding / Réservation d'IP**.
3. Récupérez l'adresse MAC de la carte Wi-Fi (ou Ethernet) du PC du docteur (Taper `ipconfig /all` dans le CMD).
4. Associez cette adresse MAC à une adresse IP mémorisable et en dehors de la plage d'attribution classique (ex: **`192.168.1.100`**).
5. Redémarrez le PC du docteur. Son IP restera `192.168.1.100` à vie.

*(Méthode alternative : Fixer l'IP manuellement via Windows -> Panneau de configuration -> Centre Réseau -> Propriétés de la carte Wi-Fi -> Protocole IPv4).*

---

## ÉTAPE 2 : INSTALLATION SUR LE PC DU DOCTEUR (PC SERVEUR)

Ce PC fera tourner la base de données et l'API pour tout le cabinet.

1. **Pré-requis :** Installez **Docker Desktop** (assurez-vous que WSL2 est activé sur Windows).
2. **Lancer le Backend (Docker) :**
   * Copiez votre dossier `gestion-des-cabines` (contenant le `docker-compose.yml`) sur le disque dur du docteur (ex: `C:\Clinix_Server`).
   * Ouvrez un terminal dans ce dossier et exécutez la commande : 
     ```bash
     docker compose up -d --build
     ```
   * Vérifiez sur Docker Desktop que les 4 conteneurs (`clinix_db`, `clinix_backend`, `clinix_frontend`, `clinix_portal`) sont "Running" et en vert.
3. **Application Desktop du Médecin ("Clinix - Cabinet Médical") :**
   * Copiez le dossier (ou l'exécutable Electron) de l'app du médecin sur le bureau.
   * Ouvrez le fichier `config.json` (ou `.env` de production) de l'application Desktop.
   * Puisque l'app tourne sur la même machine que le serveur Docker, configurez l'API URL sur `localhost` :
     ```json
     {
       "API_BASE_URL": "http://localhost:8000/api"
     }
     ```
   * Lancez l'application. Le médecin est prêt !

---

## ÉTAPE 3 : INSTALLATION SUR LE PC DE LA SECRÉTAIRE

La secrétaire n'a besoin d'aucune base de données ni Docker. Elle est un simple "Client" qui se connecte au PC du docteur.

1. **Réseau :** Assurez-vous que le PC de la secrétaire est connecté au **même réseau Wi-Fi** (ou câble) que le PC du docteur.
2. **Application Desktop de la Secrétaire ("Clinix - Secrétaire") :**
   * Copiez l'application Electron de la secrétaire sur son bureau.
   * Ouvrez son fichier `config.json` (ou la config de votre frontend Electron).
   * Remplacez l'URL par l'IP fixe que vous avez définie à l'ÉTAPE 1 :
     ```json
     {
       "API_BASE_URL": "http://192.168.1.100:8000/api" 
     }
     ```
     *(Remplacer `192.168.1.100` par la vraie IP du docteur).*
3. **Test :** Lancez l'application. Connectez-vous avec le compte secrétaire. Si ça marche, la connexion LAN est un succès !

---

## ÉTAPE 4 : LE PORTAIL PATIENT (FRONTEND-WEB / CODE QR)

Le portail patient (`front-web`) tourne DÉJÀ grâce à Docker sur le PC du Docteur (sur le port `5174`). Vous n'avez rien à installer sur les téléphones des patients, tout passe par le navigateur web.

1. **Réseau Wi-Fi Patient :**
   * Les patients doivent se connecter au Wi-Fi de la salle d'attente (qui doit être le même réseau local que le PC du docteur). 
2. **Génération du Code QR :**
   * Allez sur un site générateur de QR Code gratuit.
   * Le lien à encoder dans le QR Code est l'IP fixe du PC du docteur et le port du conteneur "portal" défini dans Docker :
     ```text
     http://192.168.1.100:5174/prendre-rdv
     ```
3. **Déploiement Physique :**
   * Imprimez ce Code QR.
   * Affichez-le dans la salle d'attente.
4. **Pourquoi ça marche automatiquement ?**
   * Lors des sessions précédentes, nous avons modifié le code source de React pour utiliser `window.location.hostname`. 
   * Quand le patient scanne le code, son navigateur s'ouvre sur `192.168.1.100`. Le code React détecte cette IP dynamiquement et sait qu'il doit envoyer ses requêtes API au `192.168.1.100:8000/api`. Zéro configuration manuelle requise !

### 🎉 Félicitations, le cabinet est 100% numérisé et opérationnel !
