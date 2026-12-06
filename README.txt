KZK SHOP — INSTALLATION (Windows)

1) Installe Node.js LTS si ce n'est pas déjà fait : https://nodejs.org/
2) Décompresse ce dossier.
3) Ouvre le dossier KZK-SHOP, puis ouvre un terminal dans ce dossier.
   Dans l'explorateur Windows : clique dans la barre d'adresse, tape cmd, puis Entrée.
4) Tape : npm install
5) Copie .env.example vers un nouveau fichier nommé .env.
6) Ouvre .env et change ADMIN_PASSWORD et SESSION_SECRET.
7) Tape : npm start
8) Ouvre http://localhost:4000
9) Panel administrateur : http://localhost:4000/admin.html

Mot de passe initial de démonstration : ChangeMoi123!
Change-le dans .env avant toute utilisation réelle.

AJOUTER DES PRODUITS
Dans le panel Admin > Produits > Ajouter un produit : titre, prix, description et image.

AJOUTER DES CLÉS
Admin > Clés de licence : sélectionne le produit puis colle une clé par ligne.
Les clés déjà importées sont ignorées. Une clé attribuée ne peut pas être réutilisée.

PAIEMENT STRIPE
Le site fonctionne en mode catalogue sans Stripe. Pour activer les paiements :
- Crée un compte Stripe et récupère la clé secrète.
- Renseigne STRIPE_SECRET_KEY dans .env.
- Configure un webhook Stripe pointant vers https://TON-DOMAINE/api/stripe/webhook
- Écoute au minimum l'événement checkout.session.completed et renseigne STRIPE_WEBHOOK_SECRET.
- Renseigne PUBLIC_URL avec l'adresse HTTPS publique du site.
Le paiement ne doit pas être utilisé en production avant d'avoir configuré et testé le webhook.

IMPORTANT
- Ce projet est un point de départ local. Les fichiers JSON conviennent à un prototype, pas à une boutique à fort trafic.
- Avant publication : HTTPS, mot de passe admin fort, sauvegardes, base de données durable, limitation des tentatives de connexion, politique de confidentialité et CGV.
- N'utilise la gestion des licences que pour des logiciels et produits que tu es autorisé à distribuer.
