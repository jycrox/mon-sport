# Mon Sport (PWA, sans serveur)
Fichiers : index.html, style.css, logic.js (calculs), app.js (interface), sw.js (hors connexion), manifeste, icônes, police Caveat (licence OFL).

## Héberger gratuitement avec GitHub Pages
1. Créer un compte sur github.com, puis un dépôt **public** nommé `mon-sport`.
2. « Add file » > « Upload files » : envoyer tous les fichiers du ZIP (à la racine, sans dossier) puis « Commit changes ».
3. Settings > Pages > Source « Deploy from a branch », branche `main`, dossier `/ (root)`, Save.
4. Après une ou deux minutes, l’adresse est https://VOTRE-PSEUDO.github.io/mon-sport/

## Installer sur le Samsung
Ouvrir l’adresse dans Chrome, menu ⋮ > « Ajouter à l’écran d’accueil » > « Installer ».
Ouvrir une fois avec Internet, puis tester en mode avion.

## Mise à jour vers la version 3 (gestion de toutes les activités)
1. Dans l’ancienne application, exporter les données.
2. Dans le **même** dépôt `mon-sport`, « Add file » > « Upload files », envoyer tous les fichiers du ZIP, puis « Commit changes ».
3. Attendre quelques minutes, ouvrir l’application avec Internet, la fermer, puis la rouvrir.
Ne pas désinstaller l’application ni effacer les données de Chrome. La migration est automatique ; l’ancienne version reste dans la clé `monsport-v1-avant-v3`.

## Mises à jour suivantes
Renvoyer les fichiers modifiés et augmenter le numéro CACHE dans sw.js. Fermer et rouvrir l’application deux fois.
Les données restent dans le téléphone ; effacer les données de Chrome les supprime, donc exporter régulièrement.
