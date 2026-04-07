# FaytekAI Hub — Micro-serveur Socket.IO

Serveur Socket.IO dédié pour le Bureau Digital de FaytekAI Hub.

## Pourquoi un serveur séparé ?

Le backend FaytekAI Hub tourne sur Vercel (serverless). Socket.IO nécessite
une connexion persistante — incompatible avec les fonctions serverless.

## Namespace

`/bureau-digital` — Events :
- `agent:status_changed` — Statut d'un agent modifié
- `agent:task_updated` — Tâche courante d'un agent modifiée
- `agent:skill_updated` — Skill d'un agent ajouté/modifié/supprimé

## Déploiement (Render)

1. Créer un nouveau Web Service sur https://render.com
2. Connecter ce repo GitHub
3. Build Command : `npm install`
4. Start Command : `npm start`
5. Ajouter les variables d'environnement :
   - `CORS_ORIGINS` = URL(s) du frontend (séparées par virgule)
   - `SOCKET_INTERNAL_SECRET` = secret partagé (≥ 32 chars)

## Variables d'environnement (backend Vercel)

Ajouter dans le backend FaytekAI Hub :
- `SOCKET_SERVER_URL` = URL du serveur Render (ex: https://faytekai-socketio.onrender.com)
- `SOCKET_INTERNAL_SECRET` = même secret que ci-dessus
